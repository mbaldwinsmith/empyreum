"""Build only the authorised Scripture text batches into a checked reader shell."""

import argparse
import hashlib
import json
from pathlib import Path

from pydantic import TypeAdapter

from . import (
    cosmos_release,
    discovery_pages,
    excerpts,
    history_release,
    network,
    patristic_parallels,
    printed_references,
    reception,
    shelf,
    voices,
)
from .bundle import ROOT, Bundle, Profile, build
from .connections import project_links, publisher_network
from .guide import compile_guide
from .portable import inline
from .publication import addresses, thread_data
from .registry import load_registry

PINS = ROOT / "sources/alpha"
GAP = "This address has a publisher’s note but no running verse text."


def encode(value):
    return json.dumps(
        value, ensure_ascii=False, separators=(",", ":"), sort_keys=True
    ).encode()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def project(edition, ids, notice):
    # Restore the opaque IDs originally assigned to this exact batch. Never
    # reuse on a changed snapshot. The entire result must match its release pin.
    verses = [v for b in edition.books for c in b.chapters for v in c.verses]
    if len(ids) != 16 * len(verses):
        raise ValueError("Wrong number of segment IDs")
    for i, v in enumerate(verses):
        v.id = "segment:" + ids[16 * i : 16 * i + 16].hex()
        if v.kind == "publisher-note":
            v.text = GAP
    edition.notice = notice
    return {
        "snapshot": edition.source.snapshot,
        "books": len(edition.books),
        "chapters": sum(len(b.chapters) for b in edition.books),
        "addresses": len(verses),
        "text": sum(v.kind == "text" for v in verses),
        "sha256": digest(encode(edition.model_dump())),
    }


def authorised(store):
    registry = load_registry(ROOT / "sources/editions.json")
    pins = json.loads((PINS / "release.json").read_bytes())
    profiles = TypeAdapter(list[Profile]).validate_json(
        (ROOT / "sources/reading-editions.json").read_bytes()
    )
    profiles.append(
        Profile.model_validate_json((ROOT / "sources/comparison.json").read_bytes())
    )
    if [p.source for p in profiles] != list(pins):
        raise ValueError("Edition list differs from authorised release")
    for key in pins:
        for archive in (registry[key].usfm, registry[key].usfx):
            if (
                digest((store / "archives" / archive.sha256).read_bytes())
                != archive.sha256
            ):
                raise ValueError("Source archive changed")
    readings = build(store, profiles, registry)
    for key, edition in zip(pins, readings.editions, strict=True):
        pin = pins[key]
        actual = project(edition, (PINS / (key + ".ids")).read_bytes(), pin["notice"])
        if actual != pin["batch"]:
            raise ValueError(f"Unapproved Scripture batch for {key}")
    # Recheck uniqueness after restoring IDs.
    return Bundle.model_validate(readings.model_dump()), registry


def reading_collections(store, dist):
    readings, registry = authorised(store)
    html = (dist / "index.html").read_text(encoding="utf-8")
    marker = "<!-- scripture-alpha -->"
    if html.count(marker) != 1:
        raise ValueError("Build a fresh reader shell")
    root = dist / "scripture"
    root.mkdir(exist_ok=False)
    catalogue = []
    for edition in readings.editions:
        source = edition.source
        key = source.id.removeprefix("edition:")
        folder = root / source.snapshot.removeprefix("snapshot:")
        folder.mkdir()
        expected = set()

        def write(name, data):
            path = folder / name
            path.write_bytes(data)
            expected.add(path)
            return digest(data)

        index = []
        texts = []
        for book in edition.books:
            chapters = []
            for c in book.chapters:
                words = [v.text for v in c.verses]
                texts.append([v.text if v.kind == "text" else "" for v in c.verses])
                labels = [
                    [
                        v.id.removeprefix("segment:"),
                        v.label,
                        int(v.kind == "publisher-note"),
                    ]
                    for v in c.verses
                ]
                sha = write(f"{len(texts)}.json", encode(words))
                chapters.append([c.label, labels, sha])
            index.append([book.code, book.name, book.aliases, chapters])
        idx = write("index.json", encode(index))
        full = write("search.json", encode(texts))
        single = Bundle(format=readings.format, editions=[edition])
        page = inline(
            html.replace(marker, '<meta name="scripture-copy">'),
            dist / "assets",
            single.model_dump_json(),
        ).encode()
        write("read.html", page)
        if set(folder.iterdir()) != expected:
            raise ValueError("Unexpected Scripture files")
        catalogue.append(
            {
                **edition.model_dump(exclude={"books"}),
                "terms": registry[key].terms,
                "count": len(index),
                "contents": [row[:2] for row in index],
                "index": idx,
                "search": full,
                "bytes": len(page),
            }
        )
        print(
            key,
            len(index),
            "books,",
            len(texts),
            "chapters,",
            len(page),
            "offline bytes",
        )
    paths = project_links(store, readings, ROOT / "sources/proposals.json")
    approved = json.loads((PINS / "connections.json").read_bytes())
    if digest(encode(paths)) != approved["sha256"]:
        raise ValueError("Unapproved source connections")
    for item in catalogue:
        edition = item["source"]["id"]
        item["references"] = [
            dict(
                edition=edition,
                origin=origin,
                targets=targets,
                printed=printed,
                note="",
                method="tag",
                difference=None,
            )
            for origin, targets, printed in paths["tags"].get(edition, [])
        ]
        item["parallels"] = [
            group
            for group in paths["parallels"].values()
            if any(r[0] == edition for r in group)
        ]
    data = encode(catalogue).decode().replace("<", r"\u003c")
    script = f'<script type="application/json" id="scripture">{data}</script>'
    records = cosmos_release.release(PINS, readings)
    shelf.build(dist, catalogue, json.loads((PINS / "release.json").read_bytes()), records, readings)
    connections = encode(records).decode().replace("<", r"\u003c")
    script += f'<script type="application/json" id="cosmos-connections">{connections}</script>'
    graph = thread_data(PINS, set(addresses(readings).values()), catalogue)
    payload = encode(graph).decode().replace("<", r"\u003c")
    script += f'<script type="application/json" id="threads">{payload}</script>'
    guide = (
        encode(compile_guide(PINS, readings, paths)).decode().replace("<", r"\u003c")
    )
    script += f'<script type="application/json" id="guide">{guide}</script>'
    html = discovery_pages.publish(dist, html, {item["id"] for item in records["items"]})
    return html, marker, script, catalogue, readings


def publish(store, dist, fetch=False):
    html, marker, script, catalogue, readings = reading_collections(store, dist)
    places = {}
    info = network.publish(store, dist / "network", fetch, encode, digest, readings, places)
    # Separate from the unchanged pinned cross-reference network.
    routes = encode(places).decode().replace("<", r"\u003c")
    script += f'<script type="application/json" id="reading-routes">{routes}</script>'
    info["publisher"] = publisher_network(
        store, readings, catalogue, PINS, {b for _, b in info["books"]}
    )
    links = encode(info)
    if digest(links) != json.loads((PINS / "network.json").read_bytes())["sha256"]:
        raise ValueError("Source network differs from the pinned batch")
    data = links.decode().replace("<", r"\u003c")
    script += f'<script type="application/json" id="network">{data}</script>'
    script += reception.release(PINS, dist, catalogue)
    script += history_release.release(PINS, dist, catalogue)
    script += voices.release(PINS, dist, store, fetch)
    book = (PINS / "incarnation.json").read_bytes()
    stamp = json.loads((ROOT / "web/src/incarnation.json").read_bytes())["sha256"]
    if digest(book) != stamp:
        raise ValueError("Changed NPNF II.4 reading text")
    (dist / f"incarnation-{stamp}.json").write_bytes(book)
    script += f'<meta name="incarnation-release" content="{stamp}">'
    early = (PINS / "early.json").read_bytes()
    pin = json.loads((ROOT / "web/src/early-pin.json").read_bytes())["sha256"]
    if digest(early) != pin:
        raise ValueError("Changed H19 or I08 projection")
    (dist / f"early-{pin}.json").write_bytes(early)
    script += f'<meta name="early-release" content="{pin}">'
    script += patristic_parallels.release(dist)
    script += printed_references.release(dist, store, fetch, json.loads((PINS / "voices.json").read_bytes())["commit"])
    semantic = patristic_parallels.pin("semantic-pin")
    key = semantic["accepted"]
    if key not in semantic["withdrawn"] and 'name="concordance-release"' in script:
        raw = (PINS / "semantic.json").read_bytes()
        if digest(raw) != key or b"<" in raw:
            raise ValueError("Changed semantic parallels")
        script += '<script type="application/json" id="semantic-links">' + raw.decode() + '</script>'
    script += excerpts.release(PINS, dist, script)
    (dist / "index.html").write_text(html.replace(marker, script), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", type=Path, required=True)
    parser.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    publish(args.store, ROOT / "web/dist", args.fetch)
