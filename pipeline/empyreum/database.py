"""Private preparation database. Every connection must enforce relationships."""

import sqlite3
from pathlib import Path


def connect(path: Path | str = ":memory:") -> sqlite3.Connection:
    db = sqlite3.connect(path)
    db.execute("PRAGMA foreign_keys=ON")
    return db


def migrate(db: sqlite3.Connection) -> None:
    """Apply numbered migrations atomically on a dedicated connection."""
    if db.in_transaction:
        raise ValueError("Finish the current transaction before migration")
    version = db.execute("PRAGMA user_version").fetchone()[0]
    migrations = sorted(Path(__file__).with_name("migrations").glob("*.sql"))
    if version > len(migrations):
        raise ValueError("Database is newer than this pipeline")
    for number, path in enumerate(migrations, 1):
        if int(path.stem) != number:
            raise ValueError("Migration sequence is incomplete")
        if number <= version:
            continue
        sql = path.read_text(encoding="utf-8")
        with db:
            db.executescript(
                f"BEGIN IMMEDIATE;\n{sql}\nPRAGMA user_version={number};\nCOMMIT;"
            )
