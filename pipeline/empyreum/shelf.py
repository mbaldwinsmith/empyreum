"""Build an isolated offline library from the approved stand-alone readers."""
import hashlib
import json
from html import escape
import math
import re
import struct
import zlib
from pathlib import Path

ASSETS = Path(__file__).with_name("offline")


def icon(size):
    """Draw a gold star with an orbital ring at native icon resolution."""
    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data)))

    image = bytearray()
    for y in range(size):
        image.append(0)
        for x in range(size):
            u, v = (abs((n + 0.5) / size - 0.5) for n in (x, y))
            r = math.hypot(u, v)
            if u ** 0.5 + v ** 0.5 < 0.56:
                image.extend((255, 219, 143))
            elif 0.35 < r < 0.362 or 0.264 < r < 0.269:
                image.extend((133, 190, 210))
            else:
                image.extend((13, 24, 43))
    header = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header)
            + chunk(b"IDAT", zlib.compress(image)) + chunk(b"IEND", b""))


def trail(folder, records, readings):
    """One indivisible pack. Any missing step withholds the whole trail."""
    by_code = {item.get("code"): item for item in records["items"]}
    if not all(key in by_code for key in ("M1", "M2", "M3")):
        return None
    edition, = [e for e in readings.editions if e.source.snapshot == records["snapshot"]]
    text = {v.id: v.text for b in edition.books for c in b.chapters for v in c.verses}
    title = "The brothers and the song"
    content = ["""<!doctype html><html lang="en-GB"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>The brothers and the song · Empyreum</title>
<style>body{max-width:38rem;padding:1rem;margin:auto;background:#0d182b;color:#eef4fc;
font:1.13rem/1.6 Georgia,serif}a{color:#b7e5f6}h1,h2{line-height:1.2;color:#ffdb8f}
small,footer{font:1rem/1.5 system-ui;overflow-wrap:anywhere}blockquote{margin:1em 0;
border-left:2px solid #ffdb8f;padding-left:1em}</style>
<a href="./">Offline library</a><main><h1>The brothers and the song</h1>
<small>Saved trail · WEB British · Check for changes online.</small>"""]
    seen = set()
    for code in ("M1", "M2", "M3"):
        step = by_code[code]
        for label, _, ids in step["passages"]:
            if label not in seen:
                seen.add(label)
                words = " ".join(text[i] for i in ids)
                content.append(f"<h2>{escape(label)}</h2><blockquote>{escape(words)}</blockquote>")
        content.extend(["<h3>" + escape(step["category"]) + "</h3>",
                        "<p>" + escape(step["claim"]) + "</p>",
                        "<p>" + escape(step["context"]) + "</p>",
                        "<small>" + escape(step["citation"]) + "</small>"])
        for label, url in [("Publisher", step["source"]), *step["sources"]]:
            content.append(f' <a href="{escape(url)}">{escape(label)} (online only)</a>')
    content.append("<footer><p>" + escape(edition.notice) +
                   "</p>Empyreum · Editorial comparisons and reading order.</footer></main>"
                   '<script>addEventListener("online",()=>location.reload());'
                   'addEventListener("pageshow",e=>{if(e.persisted)location.reload()})</script></html>')
    page = "\n".join(content).encode()
    stamp = hashlib.sha256(page).hexdigest()
    (folder / "song.pack").write_bytes(page)
    return dict(key="song", title=title, trail=True, size=len(page), sha=stamp,
                snapshot=stamp, credit=edition.notice, count=len(seen))


def build(dist, catalogue, pins, records, readings):
    folder = dist / "offline"
    folder.mkdir()
    items = []
    for entry in catalogue:
        key = entry["source"]["id"].removeprefix("edition:")
        snapshot = entry["source"]["snapshot"].removeprefix("snapshot:")
        pin = pins[key]
        if not re.fullmatch(r"[A-Za-z0-9][\w.-]*", key) or not re.fullmatch("[0-9a-f]{64}", snapshot):
            raise ValueError("Invalid edition path")
        if pin["batch"]["snapshot"] != "snapshot:" + snapshot:
            raise ValueError("Unapproved download")
        page = (dist / "scripture" / snapshot / "read.html").read_bytes()
        if len(page) != entry["bytes"] or b'id="local-readings"' not in page:
            raise ValueError("Incomplete offline reader")
        items.append(dict(key=key, title=entry["title"], snapshot=snapshot,
                          credit=pin["notice"], books=entry["count"], size=len(page),
                          chapters=pin["batch"]["chapters"],
                          addresses=pin["batch"]["addresses"], text=pin["batch"]["text"],
                          sha=hashlib.sha256(page).hexdigest()))
    if len({p["key"] for p in items}) != len(pins) or len(items) != len(pins):
        raise ValueError("Missing or repeated edition")
    manifest = dict(name="Empyreum · Offline Scripture", short_name="Empyreum",
                    start_url="./", scope="./", display="standalone", lang="en-GB",
                    background_color="#0d182b", theme_color="#0d182b", icons=[])
    for size in [192, 512]:
        name = f"star-{size}.png"
        (folder / name).write_bytes(icon(size))
        manifest["icons"].append(dict(src=name, sizes=f"{size}x{size}", type="image/png"))
    (folder / "app.webmanifest").write_text(json.dumps(manifest), encoding="utf-8")
    study = trail(folder, records, readings)
    if study:
        items.append(study)
    release = {p["key"]: p["sha"] for p in items}
    (folder / "versions.json").write_text(json.dumps(dict(version=1, packs=release)))
    packs = json.dumps(items, ensure_ascii=False, sort_keys=True).replace("<", r"\u003c")
    shell = (ASSETS / "index.html").read_text(encoding="utf-8")
    script = (ASSETS / "library.mjs").read_text(encoding="utf-8")
    shell = shell.replace("/*library*/", script).replace("/*editions*/", packs)
    (folder / "index.html").write_text(shell, encoding="utf-8")
    worker = (ASSETS / "worker.js").read_text(encoding="utf-8")
    worker = worker.replace("/*editions*/", packs).replace("/*shell*/", json.dumps(shell))
    (folder / "worker.js").write_text(worker, encoding="utf-8")
