"""Registered parallels, anchored publisher tags and a separate printed address supplement."""

import json
import sqlite3
from collections import defaultdict
from contextlib import closing

from .readings import differing_origins


def project_links(store, readings, mapping_file):
    approved = json.loads(mapping_file.read_bytes())
    if approved["version"] != 1:
        raise ValueError("Invalid parallel address version")
    groups = defaultdict(list)
    edges = defaultdict(list)
    with closing(
        sqlite3.connect(
            (store / "catalogue.sqlite").resolve().as_uri() + "?mode=ro", uri=True
        )
    ) as db:
        for edition in readings.editions:
            source = edition.source
            by_address = {
                (b.code, c.label, v.label): (
                    v.id,
                    b.name + " " + c.label + ":" + v.label,
                )
                for b in edition.books
                for c in b.chapters
                for v in c.verses
                if v.kind == "text"
            }
            for row in approved["mappings"]:
                if "edition:" + row["source"] != source.id:
                    continue
                if row["snapshot"] != source.snapshot:
                    raise ValueError("Parallel source has changed")
                (address,) = row["segments"]
                sid, label = by_address[tuple(address)]
                groups[row["passage"]].append([source.id, sid, label, row["evidence"]])
            targets = defaultdict(list)
            rows = db.execute(
                """
            SELECT l.book,l.ordinal,l.part,l.printed,n.usfm_origin,n.usfx_origin,
                   a.book,a.chapter,a.label,s.book,s.chapter,s.label
            FROM note_links l JOIN notes n USING(snapshot_id,book,ordinal)
            JOIN reference_members m USING(snapshot_id,book,ordinal,part)
            JOIN segments a ON a.snapshot_id=l.snapshot_id AND a.id=m.origin
            JOIN segments s ON s.snapshot_id=l.snapshot_id AND s.id=m.target
            WHERE l.snapshot_id=? AND l.method='tag' AND l.state='located'
            ORDER BY l.book,l.ordinal,l.part,s.position""",
                (source.snapshot,),
            )
            for row in rows:
                targets[row[:9]].append(by_address.get(row[9:]))
            for row, items in targets.items():
                origin = by_address.get(row[6:])
                if not origin or None in items or differing_origins(row[4], row[5]):
                    continue
                edges[source.id].append([origin[0], [t[0] for t in items], row[3]])
    if sum(map(len, groups.values())) != len(approved["mappings"]):
        raise ValueError("Unresolved parallel source")
    return {"version": 1, "parallels": dict(groups), "tags": dict(edges)}


def publisher_network(store, readings, catalogue, pins, codes):
    """Keep additional printed addresses outside the original tag and trail releases."""
    register = json.loads((pins / "continuations.json").read_bytes())
    [edition] = [
        e for e in readings.editions if e.source.id == "edition:" + register["edition"]
    ]
    snap = edition.source.snapshot
    if snap != register["snapshot"]:
        raise ValueError("Changed publisher snapshot")
    [item] = [i for i in catalogue if i["source"]["snapshot"] == snap]
    ids = {
        f"{b.code}.{c.label}.{v.label}": v.id
        for b in edition.books
        for c in b.chapters
        for v in c.verses
        if v.kind == "text"
    }
    book = {sid: key.split(".")[0] for key, sid in ids.items()}
    tags = item["references"]
    seen = {(tag["origin"], t) for tag in tags for t in tag["targets"]}
    extra = []
    with closing(
        sqlite3.connect(
            (store / "catalogue.sqlite").resolve().as_uri() + "?mode=ro", uri=True
        )
    ) as db:
        for b, n, loc, printed, method, targets in register["records"]:
            [row] = db.execute(
                """SELECT s.chapter,s.label,n.body,n.usfm_origin,n.usfx_origin
            FROM notes n JOIN segments s ON s.id=n.segment_id AND s.snapshot_id=n.snapshot_id
            WHERE n.snapshot_id=? AND n.book=? AND n.ordinal=?""",
                (snap, b, n),
            )
            h, v, body, usfm, usfx = row
            if (
                loc != f"{h}:{v}"
                or usfm != loc
                or usfx != loc
                or printed not in body
                or b in codes
            ):
                raise ValueError(f"Changed note at {b} {loc}")
            origin = ids[f"{b}.{h}.{v}"]
            for target in targets:
                end = ids[target]
                if (origin, end) in seen or method not in {
                    "list",
                    "inherited",
                    "printed",
                }:
                    raise ValueError("Duplicate or unclassified publisher address")
                seen.add((origin, end))
                extra.append(
                    dict(
                        edition=edition.source.id,
                        origin=origin,
                        targets=[end],
                        printed=printed,
                        note="",
                        method=method,
                        difference=None,
                    )
                )
    pairs = []
    for i, ref in enumerate(tags + extra):
        a = book[ref["origin"]]
        for b in sorted({book[sid] for sid in ref["targets"]}):
            if a not in codes or b not in codes:
                pairs.append([a, b, i])
    return dict(snapshot=snap, extra=extra, pairs=pairs)
