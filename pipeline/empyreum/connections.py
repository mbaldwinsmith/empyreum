"""Only registered parallel addresses and explicit, anchored publisher tags."""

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
