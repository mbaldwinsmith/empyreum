"""Private preparation database. Every connection must enforce relationships."""

import sqlite3
from pathlib import Path


def connect(path: Path | str = ":memory:") -> sqlite3.Connection:
    db = sqlite3.connect(path)
    db.execute("PRAGMA foreign_keys=ON")
    return db
