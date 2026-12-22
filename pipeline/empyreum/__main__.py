"""Acquire and inventory all registered Scripture editions. No publication."""

import argparse
import json
from contextlib import closing
from http.client import HTTPException
from pathlib import Path
from xml.parsers.expat import ExpatError
from zipfile import BadZipFile

from .acquire import acquire
from .database import connect, migrate
from .inventory import inventory
from .registry import load_registry

ROOT = Path(__file__).resolve().parents[2]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--local", type=Path, metavar="DIRECTORY")
    mode.add_argument("--download", action="store_true")
    parser.add_argument("--register", type=Path, default=ROOT / "sources/editions.json")
    parser.add_argument("--store", type=Path, default=ROOT / ".local")
    args = parser.parse_args()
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
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
