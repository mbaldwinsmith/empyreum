"""Publish source citations only. Native addresses are optional, edition-specific aids."""

import json
import sqlite3
from collections import Counter
from contextlib import closing

from . import concordance


def project(db, report, folder, encode, digest):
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

    def parts(address):
        book, chapter, verse = address.split(".")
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
        row = (line, votes, masks[line], a, c, v, b, d, w, e, u)
        shards[a].append(row)
        if a != b:
            shards[b].append(row)
    if sum(totals.values()) + withheld != source["expected"]["rows"]:
        raise ValueError("Incomplete source coverage")
    folder.mkdir()
    hashes = []
    for rows in shards:
        data = encode(rows)
        sha = digest(data)
        (folder / (sha + ".json")).write_bytes(data)
        hashes.append(sha)
    tv = config["tvTms"]
    return {
        "version": 1,
        "source": {k: source[k] for k in ("credit", "terms", "sha256", "snapshot")},
        "numbering": {k: tv[k] for k in ("credit", "source", "terms", "sha256")},
        "books": books,
        "snapshots": [config["editions"][k]["snapshot"] for k in editions],
        "report": report,
        "matched": sum(bool(m) for m in masks),
        "crossBook": withheld,
        "pairs": [(a, b, n) for (a, b), n in sorted(totals.items())],
        "hashes": hashes,
    }


def publish(store, folder, fetch, encode, digest):
    report = concordance.build(store, store, fetch)
    with closing(sqlite3.connect(store / "concordance.sqlite")) as db:
        return project(db, report, folder, encode, digest)
