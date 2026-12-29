"""Build an isolated offline library from the approved stand-alone readers."""
import hashlib
import json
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


def build(dist, catalogue, pins):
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
    packs = json.dumps(items, ensure_ascii=False, sort_keys=True).replace("<", r"\u003c")
    shell = (ASSETS / "index.html").read_text(encoding="utf-8")
    script = (ASSETS / "library.mjs").read_text(encoding="utf-8")
    shell = shell.replace("/*library*/", script).replace("/*editions*/", packs)
    (folder / "index.html").write_text(shell, encoding="utf-8")
    worker = (ASSETS / "worker.js").read_text(encoding="utf-8")
    worker = worker.replace("/*editions*/", packs).replace("/*shell*/", json.dumps(shell))
    (folder / "worker.js").write_text(worker, encoding="utf-8")
