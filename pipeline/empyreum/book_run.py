"""Queue private publisher-note investigations and report the current review state."""

import argparse
import hashlib
import json
import tempfile
from collections import Counter
from contextlib import closing
from pathlib import Path

from .database import connect, migrate
from .discovery import ROOT
from .readings import differing_origins
from .research import Proposal, investigate

QUERY = """
SELECT l.ordinal,l.part,l.method,l.printed,l.first_address,l.last_address,l.state,
       n.body,n.usfm_origin,n.usfx_origin,a.chapter,a.label,a.body,
       b.book,b.chapter,b.label,b.body,l.first_id=l.last_id
FROM note_links l JOIN notes n USING(snapshot_id,book,ordinal)
LEFT JOIN segments a ON a.snapshot_id=l.snapshot_id AND a.id=n.segment_id
LEFT JOIN segments b ON b.snapshot_id=l.snapshot_id AND b.id=l.first_id
WHERE l.snapshot_id=? AND l.book=? ORDER BY l.ordinal,l.part
"""


def stage(db, task):
    read, critic, revised = db.execute(
        """
    SELECT r.report,c.report,EXISTS(SELECT 1 FROM investigations WHERE previous=i.id)
    FROM investigations i LEFT JOIN readings_independent r ON r.task=i.id
    LEFT JOIN critiques c ON c.task=i.id WHERE i.id=?""",
        (task,),
    ).fetchone()
    if revised:
        return "challenged"
    if not read:
        return "proposed"
    if json.loads(read)["missing"]:
        return "unresolved"
    if critic:
        return "verified" if json.loads(critic)["result"] == "submit" else "challenged"
    return "proposed"


def queue(db, source, book):
    view = db.execute(
        """SELECT a.snapshot_id,s.manifest FROM active_snapshots a
        JOIN snapshots s ON s.id=a.snapshot_id JOIN books b ON b.snapshot_id=s.id
        WHERE a.source_id=? AND b.code=?""",
        (source, book),
    ).fetchone()
    if not view:
        raise ValueError("Book outside the active catalogue")
    snapshot, manifest = view
    counts = Counter(proposed=0, verified=0, challenged=0, unresolved=0)
    records = []
    existing = dict(
        db.execute(
            "SELECT proposal,id FROM investigations WHERE previous IS NULL ORDER BY id"
        )
    )
    for (
        ordinal,
        part,
        method,
        printed,
        first,
        last,
        state,
        note,
        usfm,
        usfx,
        ch,
        v,
        text,
        b,
        c,
        w,
        target,
        single,
    ) in db.execute(QUERY, (snapshot, book)):
        evidence = dict(
            snapshot=snapshot,
            source=source,
            book=book,
            ordinal=ordinal,
            part=part,
            method=method,
            printed=printed,
            first=first,
            last=last,
            note=note,
            usfm=usfm,
            usfx=usfx,
        )
        row = dict(evidence=evidence, state="unresolved")
        if state != "located":
            row["reason"] = state
        elif not text or not target:
            row["reason"] = "missing running text"
        elif differing_origins(usfm, usfx):
            row["reason"] = "origin disagreement"
        elif not single or first != last:
            row["reason"] = "range requires a span review"
        elif method not in {"tag", "list", "inherited"}:
            row["reason"] = "unconfirmed method"
        else:
            origin = "/".join([source, book, ch, v])
            dest = "/".join([source, b, c, w])

            def identify(address):
                return investigate(db, "scripture", data={"address": address})

            basis = json.dumps(evidence, ensure_ascii=False, sort_keys=True)
            draft = dict(
                researcher="Empyreum publisher-note importer v1",
                origin=identify(origin),
                target=identify(dest),
                verb="refers to",
                claim=f"The publisher’s note at {origin} refers to {dest}.",
                evidence=basis,
                alternative="The note may offer context. It cannot by itself establish a direct quotation.",
                uncertainty={
                    "tag": "Check the tag against the printed note and both passages.",
                    "list": "The target continues a list. Check the punctuation and the start of the list.",
                    "inherited": "The book name is inferred from the earlier reference. Check this interpretation.",
                }[method],
            )
            proposal = Proposal.model_validate(draft)
            key = proposal.model_dump_json()
            task = existing.get(key)
            if task is None:
                task = investigate(db, "propose", data=draft)
                existing[key] = task
            row.update(
                origin=origin,
                target=dest,
                task=task,
                state=stage(db, task),
                revision=hashlib.sha256(key.encode()).hexdigest(),
            )
        counts[row["state"]] += 1
        records.append(row)
    return dict(
        source=source,
        book=book,
        snapshot=snapshot,
        manifest=json.loads(manifest),
        counts=dict(counts),
        records=records,
    )


def run(store: Path, source: str, book: str):
    store = store.resolve()
    if store.is_relative_to(ROOT) and not store.is_relative_to(ROOT / ".local"):
        raise ValueError("Use a private catalogue")
    path = store / "catalogue.sqlite"
    if not path.is_file() or path.is_symlink():
        raise ValueError("Expected an existing private catalogue")
    with closing(connect(path)) as db:
        migrate(db)
        with db:
            db.execute("BEGIN IMMEDIATE")
            report = queue(db, source, book)
    data = json.dumps(report, sort_keys=True, ensure_ascii=False, indent=2).encode()
    destination = store / ("run-" + hashlib.sha256(data).hexdigest() + ".json")
    with tempfile.TemporaryDirectory(dir=store) as tmp:
        temp = Path(tmp) / "report.json"
        temp.write_bytes(data)
        temp.replace(destination)
    return destination, report["counts"]


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--store", type=Path, required=True)
    p.add_argument("--source", required=True)
    p.add_argument("--book", required=True)
    args = p.parse_args()
    file, summary = run(args.store, args.source, args.book)
    print(file.name, json.dumps(summary))
