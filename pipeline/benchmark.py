"""Linux/macOS offline release rehearsal. Run from pipeline with locked uv."""

import json
import os
import sqlite3
import subprocess
import sys
import time
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

from empyreum.alpha import authorised

ROOT = Path(__file__).resolve().parents[1]


def measure():
    import resource

    from empyreum.__main__ import main

    sys.argv.pop(1)
    start = time.monotonic()
    if main():
        raise SystemExit("Incomplete import")
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    print(
        json.dumps(
            {
                "seconds": round(time.monotonic() - start, 2),
                "peak_MiB": round(
                    peak / (1048576 if sys.platform == "darwin" else 1024), 2
                ),
            }
        )
    )


def run():
    with TemporaryDirectory() as tmp:
        for name in ("clean", "repeat"):
            proc = subprocess.run(
                [
                    sys.executable,
                    __file__,
                    "measure",
                    "--local",
                    str(ROOT / "dev/import-kit"),
                    "--store",
                    tmp,
                    "--ingest",
                    "--proposals",
                    str(ROOT / "sources/proposals.json"),
                ],
                stdout=subprocess.PIPE,
                text=True,
            )
            print(proc.stdout, flush=True)
            proc.check_returncode()
            subprocess.run(
                [sys.executable, "-m", "pytest", "-q", "verify_import.py"],
                env={**os.environ, "EMPYREUM_STORE": tmp},
                check=True,
            )
            readings, _ = authorised(Path(tmp))
            with closing(sqlite3.connect(Path(tmp) / "catalogue.sqlite")) as db:

                def count(sql):
                    return db.execute(sql).fetchone()[0]

                print(
                    name,
                    {
                        "books": sum(len(e.books) for e in readings.editions),
                        "addresses": count("SELECT count(*) FROM segments"),
                        "indexed": count("SELECT count(*) FROM segment_search"),
                        "index_bytes": count("""SELECT sum(pgsize) FROM dbstat WHERE name GLOB 'segment_search_*'
                    OR name IN ('lookup_names','neighbours','reverse_neighbours','sqlite_autoindex_neighbours_1','sqlite_autoindex_lookup_names_1')"""),
                        "private_proposals": count("SELECT count(*) FROM proposals"),
                        "note_only": count(
                            "SELECT count(*) FROM segments WHERE body=''"
                        ),
                        "unresolved": count(
                            "SELECT count(*) FROM note_links WHERE state!='located'"
                        ),
                    },
                    flush=True,
                )
            del readings


if __name__ == "__main__":
    if len(sys.argv) == 1:
        run()
    elif sys.argv[1] == "measure":
        measure()
