"""Build the private, citation-only reception index. No publication side effects."""

import argparse
import gzip
import hashlib
import html
import json
import re
import sqlite3
import subprocess
import tempfile
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import urlopen
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
REGISTER = ROOT / "sources/reception.json"
SITE = ROOT / "web/dist"


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def encode(data):
    return (
        json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        .replace("<", r"\u003c")
        .encode()
    )


def checked(path, sha):
    if digest(path.read_bytes()) != sha:
        raise ValueError(f"Source changed: {path.name}")
    return path


def acquire(cfg, store, fetch):
    for name, source in cfg["files"].items():
        target = store / name
        if not target.exists() and fetch:
            with urlopen(source["url"], timeout=120) as response:
                raw = response.read()
            if digest(raw) != source["sha256"]:
                raise ValueError(f"Download changed: {name}")
            target.write_bytes(raw)
        checked(target, source["sha256"])


def addresses(cfg, site):
    html = (site / "index.html").read_text()
    manifest = json.loads(
        re.search(
            r'<script type="application/json" id="scripture">(.+?)</script>', html
        )[1]
    )
    [entry] = [e for e in manifest if e["source"]["id"] == cfg["edition"]]
    if (
        entry["source"]["snapshot"] != cfg["snapshot"]
        or entry["index"] != cfg["index_sha256"]
    ):
        raise ValueError("Reader inventory changed")
    path = site / "scripture" / cfg["snapshot"].split(":")[1] / "index.json"
    found = {}
    for code, _, _, chapters in json.loads(
        checked(path, cfg["index_sha256"]).read_bytes()
    ):
        for chapter, verses, _ in chapters:
            for sid, label, note in verses:
                k = (code, chapter, label)
                if k in found:
                    raise ValueError("Ambiguous native label")
                found[k] = "" if note else sid
    return found


def directory(cfg, store, db):
    titles = {}
    for vol in cfg["volumes"]:
        root = ET.parse(store / (vol + ".xml"))
        if root.findtext(".//DC.Rights") != "Public Domain":
            raise ValueError("Recheck edition notice")
        for node in root.iter():
            if not re.fullmatch("div[1-9]", node.tag):
                continue
            key = node.attrib["id"]
            title = " ".join(node.attrib["title"].split())
            db.execute("insert into section values(?,?,?)", (vol, key, title))
            titles[vol, key] = title
    links = []
    for group, vol, key in cfg["shelf"]:
        parts = key.split(".")
        path = [titles[vol, ".".join(parts[: i + 1])] for i in range(len(parts))]
        name = cfg["labels"].get(vol, {}).get(parts[0])
        if name:
            path[0] = name
        link = f"https://ccel.org/ccel/schaff/{vol}/{vol}.{key}.html"
        links.append(
            [
                group,
                "CCEL · " + cfg["volumes"][vol] + " · " + key,
                " · ".join(path),
                link,
            ]
        )
    links.extend(cfg["links"])
    if len({link[3] for link in links}) != len(links) or any(
        not link[3].startswith("https://") for link in links
    ):
        raise ValueError("Invalid bibliography")
    return links


def citations(cfg, store, db, native):
    authorities, works, groups = {}, {}, {}
    counts = Counter()
    titles = defaultdict(set)
    blanks, held = [], []
    missing = []
    caveats = Counter()
    with (store / "quotation.jsonl").open("rb") as rows:
        for line in rows:
            r = json.loads(line)
            key, chapter, verse = r["book"], r["chapter"], r["verse"]
            name, ref = r["book_name"], r["reference"]
            ident, who, title = r["id"], r["father"], r["source_work"]
            if (
                not who.strip()
                or not name.strip()
                or not re.fullmatch("[A-Z0-9]{3}", key)
                or type(ident) is not int
                or ident < 1
                or type(chapter) is not int
                or type(verse) is not int
                or min(chapter, verse) < 1
                or r["verse_end"] is not None
                or ref != f"{name} {chapter}:{verse}"
                or r["url"]
                != f"https://www.sermonindex.net/commentary/ecf/{key}/{chapter}/"
            ):
                raise ValueError(f"Unrecognised address at {ident}")
            counts[who] += 1
            titles[who].add(title)
            raw = (key, chapter, verse)
            if raw not in groups:
                mapped = cfg["aliases"].get(key, key)
                sid = native.get((mapped, str(chapter), str(verse)), "")
                groups[raw] = [name, key, chapter, verse, sid, []]
                db.execute(
                    "insert into address values(?,?,?,?,?)", (ref, *raw, sid or None)
                )
            group = groups[raw]
            if group[0] != name:
                raise ValueError("Inconsistent reference")
            if not group[4]:
                missing.append(ident)
            if ident in cfg["withholdWork"]:
                held.append(ident)
                title = ""
            elif not title.strip():
                blanks.append(ident)
                title = ""
            elif title[0].islower():
                raise ValueError(f"Inspect possible text in work field at {ident}")
            if "as quoted" in who.lower():
                caveats["quoted"] += 1
            a = authorities.setdefault(who, len(authorities))
            w = works.setdefault(title, len(works))
            group[5].append([ident, a, w])
            db.execute(
                "insert into citation values(?,?,?,?,?)",
                (ident, ref, who, title, digest(line)),
            )
    expected = [
        json.loads(line) for line in (store / "father.jsonl").read_bytes().splitlines()
    ]
    if (
        len(expected) != len(counts)
        or {a["father"]: (a["quotations"], a["works"]) for a in expected}
        != {a: (n, len(titles[a])) for a, n in counts.items()}
        or sorted(held) != sorted(cfg["withholdWork"])
    ):
        raise ValueError("Attribution inventory changed")
    report = dict(
        rows=counts.total(),
        labels=len(counts),
        addresses=len(groups),
        books=len({b for b, _, _ in groups}),
        missingAddresses=sum(not g[4] for g in groups.values()),
        missingRows=missing,
        blankWork=blanks,
        withheldWork=held,
        quoted=caveats["quoted"],
    )
    return dict(
        authors=list(authorities), works=list(works), groups=list(groups.values())
    ), report


def build(cfg, store, site, db):
    if cfg["version"] != 1:
        raise ValueError("Unsupported register")
    db.executescript("""
    pragma foreign_keys=on;
    create table section(volume text, locator text, title text, primary key(volume,locator));
    create table address(ref text primary key, book text, chapter integer, verse integer, sid text, unique(book,chapter,verse));
    create table citation(id integer primary key,ref text references address, attribution text, work text, line_sha256 text);
    create index by_ref on citation(ref);
    create index by_author on citation(attribution,work);
    """)
    links = directory(cfg, store, db)
    data, audit = citations(cfg, store, db, addresses(cfg, site))
    audit.update(
        volumes=len(cfg["volumes"]),
        sections=db.execute("select count(*) from section").fetchone()[0],
        links=len(links),
        register=digest(encode(cfg)),
    )
    data.update(
        version=1,
        links=links,
        register=audit["register"],
        **{k: cfg[k] for k in ("index", "edition", "editionName", "snapshot")},
    )
    payload = encode(data)
    audit["sha256"] = digest(payload)
    return payload, audit


def release(pins, dist, catalogue):
    """Publish only the exact approved metadata file, separate from the page."""
    approval = json.loads((pins / "reception-release.json").read_bytes())
    sha = approval["accepted"]
    if (
        approval["version"] != 1
        or approval["scope"] != "citation-metadata-and-links"
        or not sha
        or sha in approval["withdrawn"]
    ):
        raise ValueError("No active reception release")
    raw = gzip.decompress((pins / "reception.json.gz").read_bytes())
    if digest(raw) != sha:
        raise ValueError("Unapproved reception revision")
    data = json.loads(raw)
    [item] = [e for e in catalogue if e["source"]["id"] == data["edition"]]
    reader_pin = json.loads((ROOT / "web/src/packet.json").read_bytes())
    if (
        reader_pin != {"version": 1, "sha256": sha}
        or data["version"] != 1
        or data["register"] != approval["register"]
        or item["source"]["snapshot"] != data["snapshot"]
        or item["index"] != approval["index"]
        or len(data["groups"]) != approval["addresses"]
        or len(data["links"]) != approval["links"]
        or sum(len(group[5]) for group in data["groups"]) != approval["rows"]
    ):
        raise ValueError("Reception release and reader differ")
    (dist / f"reception-{sha}.json").write_bytes(raw)
    return f'<meta name="reception-release" content="{sha}">'


def preview(payload):
    web = ROOT / "web"
    js = subprocess.check_output(
        [
            str(web / "node_modules/.bin/esbuild"),
            "src/review-index.ts",
            "--bundle",
            "--minify",
            "--platform=browser",
        ],
        cwd=web,
    )
    template = (web / "review-index.html").read_bytes()
    review = json.loads((ROOT / "sources/reception-review.json").read_bytes())
    notes = ""
    if digest(payload) == review["sha256"]:
        notes = (
            "<details><summary>Review this batch</summary>\n"
            + "\n".join(
                "<p>" + html.escape(line, quote=False) + "</p>"
                for line in review["notes"]
            )
            + "\n</details>"
        )
    template = template.replace(b"<!--REVIEW-->", notes.encode())
    css = (web / "src/reception.css").read_bytes()
    return (
        template.replace(b"/*STYLE*/", css)
        .replace(b"/*SCRIPT*/", js)
        .replace(b"<!--DATA-->", payload)
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--store", type=Path, required=True)
    parser.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    cfg = json.loads(REGISTER.read_bytes())
    store = args.store.resolve()
    if store.is_relative_to(ROOT / "web") or (
        store.is_relative_to(ROOT) and not store.is_relative_to(ROOT / ".local")
    ):
        parser.error("Use .local or a private folder outside the project")
    store.mkdir(parents=True, exist_ok=True)
    acquire(cfg, store, args.fetch)
    with tempfile.TemporaryDirectory(dir=store) as tmp:
        out = Path(tmp)
        db = sqlite3.connect(out / "reception.sqlite")
        try:
            with db:
                data, audit = build(cfg, store, SITE, db)
        finally:
            db.close()
        (out / "reception.json").write_bytes(data)
        (out / "audit.json").write_bytes(encode(audit))
        (out / "Empyreum-Sources.html").write_bytes(preview(data))
        for file in out.iterdir():
            file.replace(store / file.name)
    print({k: len(v) if isinstance(v, list) else v for k, v in audit.items()})


if __name__ == "__main__":
    main()
