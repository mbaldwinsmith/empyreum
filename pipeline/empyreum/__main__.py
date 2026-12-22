"""Acquire, inventory and optionally import all registered Scripture editions. No publication."""

import argparse
import json
from contextlib import closing
from http.client import HTTPException
from pathlib import Path
from xml.parsers.expat import ExpatError
from zipfile import BadZipFile

from .acquire import acquire
from .database import connect, migrate
from .importer import ingest
from .inventory import inventory
from .references import apply_proposals
from .registry import load_registry

ROOT = Path(__file__).resolve().parents[2]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--local", type=Path, metavar="DIRECTORY")
    mode.add_argument("--download", action="store_true")
    parser.add_argument("--register", type=Path, default=ROOT / "sources/editions.json")
    parser.add_argument("--store", type=Path, default=ROOT / ".local")
    parser.add_argument(
        "--ingest",
        action="store_true",
        help="Reconcile and store all Scripture books after inventory",
    )
    parser.add_argument(
        "--proposals",
        type=Path,
        help="Optional versioned proposal set to replace on current editions",
    )
    args = parser.parse_args()
    if args.proposals and not args.ingest:
        parser.error("--proposals requires --ingest")
    editions = load_registry(args.register)
    args.store.mkdir(parents=True, exist_ok=True)
    failed = False
    with closing(connect(args.store / "catalogue.sqlite")) as db:
        migrate(db)
        for edition in editions.values():
            try:
                key, a, b = acquire(
                    db, edition, args.store / "archives", local=args.local
                )
                report = inventory(edition, a, b)
            except (
                ValueError,
                OSError,
                BadZipFile,
                ExpatError,
                HTTPException,
            ) as error:
                print(edition.id, error)
                failed = True
                continue
            with db:
                db.execute(
                    "INSERT INTO inventories VALUES (?,?) ON CONFLICT(snapshot_id) DO NOTHING",
                    (key, json.dumps(report, sort_keys=True)),
                )
            counts = report["usfm"]["expected"]
            print(
                f"{edition.id} | {len(counts)} books with verse markers | {sum(counts.values())} markers | {len(report['problems'])} problems"
            )
            for problem in report["problems"]:
                failed = True
                print(problem)
            if args.ingest and not report["problems"]:
                complete = ingest(db, key, a, b, report)
                failed |= not complete
                totals = db.execute(
                    "SELECT sum(stored),sum(note_count),sum(empty_count), count(error) FROM book_checks WHERE snapshot_id=?",
                    (key,),
                ).fetchone()
                print(
                    edition.id,
                    "segments, notes, empty, quarantined:",
                    totals,
                    flush=True,
                )
        if not failed and args.proposals:
            apply_proposals(db, json.loads(args.proposals.read_bytes()), editions)
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
