"""Publish source citations only. Native addresses are optional, edition-specific aids."""

import json
import sqlite3
from collections import Counter
from contextlib import closing

from . import concordance, navigation
from .discovery import ROOT, acquire


def project(db, readings, tv, folder, encode, digest, places=None):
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
    spans = {}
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
                raise ValueError("Unexpected first-pass cross-book match")
            spans[line] = [votes, a, c, v, b, d, w, end, e, u]
            continue
        totals[a, b] += 1
        row = [line, votes, 0, a, c, v, b, d, w, e, u]
        rows.append(row)
        shards[a].append(row)
        if a != b:
            shards[b].append(row)
    if sum(totals.values()) + len(spans) != source["expected"]["rows"]:
        raise ValueError("Incomplete source coverage")
    pins = ROOT / "sources/alpha"
    nav = json.loads((pins / "navigation.json").read_bytes())
    series = json.loads((pins / "guide.json").read_bytes())["series"]
    moves, report = navigation.reconcile(
        db, editions, books, readings, nav, series, tv, rows, limits, places
    )
    # Each adjacent-book target has two index entries, one original citation.
    # Derive the boundary from the complete source grid, never native book order.
    shared = {}
    standard = nav["standard"]
    bit = 1 << editions.index(standard)
    web = next(e for e in readings.editions if e.source.id == "edition:" + standard)
    native = navigation.inventory(web)
    moves_by_slot = {
        (b, ch, i): (h, v + i - lo)
        for b, ch, lo, hi, h, v in moves[editions.index(standard)]
        for i in range(lo, hi + 1)
    }
    for line, (votes, a, c, v, b, d, w, end, e, u) in spans.items():
        if b + 1 != end or e != 1 or (books[b][1], d + 1) in limits:
            raise ValueError("Review unrecognised book boundary")
        last = limits[books[b][1], d]
        halves = [
            [line, votes, bit, a, c, v, b, d, w, d, last],
            [line, votes, bit, a, c, v, end, 1, 1, e, u],
        ]
        for row in halves:
            _, _, _, _, _, _, target, ch, lo, _, hi = row
            if lo > hi:
                raise ValueError("Empty cross-book span")
            for book, h, first, final in ((a, c, v, v), (target, ch, lo, hi)):
                for i in range(first, final + 1):
                    slot = moves_by_slot.get((book, h, i), (h, i))
                    if (
                        slot != (h, i)
                        and [books[book][1], h, i, *slot] not in nav["mergedEnds"]
                    ):
                        raise ValueError("Review moved cross-book member")
                    if slot[1] not in native.get((books[book][1], slot[0]), {}):
                        raise ValueError("Missing cross-book member")
            totals[a, target] += 1
            shards[a].append(row)
            if a != target:
                shards[target].append(row)
        shared[str(line)] = halves
        rows.append(halves[0])
    for key, counts in report.items():
        if key == standard:
            counts["candidate"] += len(spans)
        else:
            counts["cross-book"] = len(spans)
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
        data = encode(sorted(shard))
        sha = digest(data)
        (folder / (sha + ".json")).write_bytes(data)
        hashes.append(sha)
    tv = config["tvTms"]
    return {
        "version": 3,
        "spans": shared,
        "cautions": nav["cautions"],
        "moves": moves,
        "recovered": recovered,
        "source": {k: source[k] for k in ("credit", "terms", "sha256", "snapshot")},
        "numbering": {k: tv[k] for k in ("credit", "source", "terms", "sha256")},
        "books": books,
        "snapshots": [config["editions"][k]["snapshot"] for k in editions],
        "report": report,
        "matched": sum(bool(r[2]) for r in rows),
        "crossBook": len(spans),
        "pairs": [(a, b, n) for (a, b), n in sorted(totals.items())],
        "hashes": hashes,
    }


def publish(store, folder, fetch, encode, digest, readings, places=None):
    concordance.build(store, store, fetch)
    config = json.loads((ROOT / "sources/numbering.json").read_bytes())
    text = acquire(store, "TVTMS.txt", config["tvTms"], False).decode("utf-8-sig")
    with closing(sqlite3.connect(store / "concordance.sqlite")) as db, db:
        return project(db, readings, text, folder, encode, digest, places)
