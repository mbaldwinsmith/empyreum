"""Publish source citations only. Native addresses are optional, edition-specific aids."""

import json
import sqlite3
from collections import Counter
from contextlib import closing

from . import concordance, navigation
from .discovery import ROOT, acquire


def project(db, readings, tv, folder, encode, digest):
    metadata = {k: json.loads(v) for k, v in db.execute("SELECT * FROM provenance")}
    source, config = metadata["open.zip"], metadata["numbering.json"]
    if source["status"] != "alpha-source-references":
        raise ValueError("Not a public source batch")
    books = list(config["osisToUsfm"].items())
    codes = {code: i for i, (code, _) in enumerate(books)}
    editions = list(config["editions"])
    if len(editions) > 8:
        raise ValueError("Expand edition mask before publication")
    masks = bytearray(source["expected"]["rows"] + 2)
    for bit, name in enumerate(editions):
        for (line,) in db.execute(
            "SELECT line FROM resolution WHERE edition=? AND state='candidate'", (name,)
        ):
            masks[line] |= 1 << bit

    limits = Counter()
    rows = []

    def parts(address):
        book, chapter, verse = address.split(".")
        key = books[codes[book]][1], int(chapter)
        limits[key] = max(limits[key], int(verse))
        return codes[book], int(chapter), int(verse)

    shards = [[] for _ in books]
    totals = Counter()
    withheld = 0
    for line, origin, first, last, votes, state in db.execute(
        "SELECT line,origin,first,last,votes,status FROM candidate ORDER BY line"
    ):
        a, c, v = parts(origin)
        b, d, w = parts(first)
        end, e, u = parts(last)
        if state != "accepted":
            raise ValueError("Unexpected source syntax")
        if b != end:
            if masks[line]:
                raise ValueError("Cross-book range cannot yield a reading")
            withheld += 1
            continue
        totals[a, b] += 1
        row = [line, votes, 0, a, c, v, b, d, w, e, u]
        rows.append(row)
        shards[a].append(row)
        if a != b:
            shards[b].append(row)
    if sum(totals.values()) + withheld != source["expected"]["rows"]:
        raise ValueError("Incomplete source coverage")
    pins = ROOT / "sources/alpha"
    nav = json.loads((pins / "navigation.json").read_bytes())
    series = json.loads((pins / "guide.json").read_bytes())["series"]
    moves, report = navigation.reconcile(
        db, editions, books, readings, nav, series, tv, rows, limits
    )
    for counts in report.values():
        counts["cross-book"] = withheld
    db.executemany(
        "insert into navigation values(?,?,?)",
        ((r[0], masks[r[0]], r[2]) for r in rows),
    )
    recovered = sum(bool(r[2]) and not masks[r[0]] for r in rows)
    if any(masks[r[0]] and not r[2] for r in rows):
        raise ValueError("Lost a navigable reference")
    folder.mkdir()
    hashes = []
    for shard in shards:
        data = encode(shard)
        sha = digest(data)
        (folder / (sha + ".json")).write_bytes(data)
        hashes.append(sha)
    tv = config["tvTms"]
    return {
        "version": 2,
        "cautions": nav["cautions"],
        "moves": moves,
        "recovered": recovered,
        "source": {k: source[k] for k in ("credit", "terms", "sha256", "snapshot")},
        "numbering": {k: tv[k] for k in ("credit", "source", "terms", "sha256")},
        "books": books,
        "snapshots": [config["editions"][k]["snapshot"] for k in editions],
        "report": report,
        "matched": sum(bool(r[2]) for r in rows),
        "crossBook": withheld,
        "pairs": [(a, b, n) for (a, b), n in sorted(totals.items())],
        "hashes": hashes,
    }


def publish(store, folder, fetch, encode, digest, readings):
    concordance.build(store, store, fetch)
    config = json.loads((ROOT / "sources/numbering.json").read_bytes())
    text = acquire(store, "TVTMS.txt", config["tvTms"], False).decode("utf-8-sig")
    with closing(sqlite3.connect(store / "concordance.sqlite")) as db, db:
        return project(db, readings, text, folder, encode, digest)
