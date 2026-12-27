"""Index source candidates in a separate private database. No public projector."""

import argparse
import hashlib
import io
import json
import re
import sqlite3
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCHEMA = """
CREATE TABLE provenance(file TEXT PRIMARY KEY, metadata TEXT NOT NULL);
CREATE TABLE candidate(line INTEGER PRIMARY KEY, origin TEXT, first TEXT, last TEXT,
    votes INTEGER, raw_target TEXT, status TEXT NOT NULL);
CREATE INDEX forward ON candidate(origin);
CREATE INDEX reverse ON candidate(first,last);
CREATE TABLE entity(id TEXT PRIMARY KEY, name TEXT, ustrong TEXT, category TEXT,
    subtype TEXT, line INTEGER UNIQUE, excluded INTEGER);
CREATE INDEX by_name ON entity(name COLLATE NOCASE);
CREATE TABLE form(line INTEGER PRIMARY KEY, entity TEXT REFERENCES entity(id),
    role TEXT, alias TEXT, source_name TEXT, strong TEXT, translations TEXT);
CREATE INDEX by_alias ON form(alias COLLATE NOCASE);
CREATE INDEX by_entity ON form(entity);
CREATE TABLE occurrence(line INTEGER REFERENCES form(line), ordinal INTEGER,
    address TEXT, raw TEXT, PRIMARY KEY(line,ordinal));
CREATE INDEX by_address ON occurrence(address);
CREATE TABLE issue(file TEXT,line INTEGER,reason TEXT);
"""
ADDRESS = re.compile(r"[1-3]?[A-Za-z]+\.[1-9]\d*\.[1-9]\d*")
STEP = re.compile(r"(?:LXX\.)?\w+\.\d+\.\d+[a-z]?")


def references(db, stream):
    header = next(stream).rstrip().split("\t")
    if header[:3] != ["From Verse", "To Verse", "Votes"]:
        raise ValueError("Unexpected OpenBible header")
    counts = dict(rows=0, accepted=0, ranges=0, unresolved=0, malformed=0)
    for line, row in enumerate(stream, 2):
        counts["rows"] += 1
        cols = row.rstrip("\r\n").split("\t")
        if len(cols) != 3 or not re.fullmatch(r"-?\d+", cols[2]):
            db.execute("INSERT INTO issue VALUES ('open.zip',?,'malformed')", (line,))
            counts["malformed"] += 1
            continue
        origin, target, votes = cols
        first, _, last = target.partition("-")
        valid = all(
            ADDRESS.fullmatch(v) for v in (origin, first, last or first)
        ) and not target.endswith("-")
        status = "accepted" if valid else "unresolved"
        counts[status] += 1
        counts["ranges"] += bool(last)
        db.execute(
            "INSERT INTO candidate VALUES(?,?,?,?,?,?,?)",
            (line, origin, first, last or first, int(votes), target, status),
        )
    return counts


def identities(db, stream):
    counts = dict(entities=0, forms=0, excluded=0, occurrences=0, unresolved=0)
    rows = enumerate(stream, 1)
    for _, row in rows:
        marker = row.split("\t")[0].strip()
        # The three documentation examples have no space after the divider.
        if not marker.startswith("$========== "):
            continue
        category = marker.split(" ", 1)[1]
        line, raw = next(rows)
        cells = raw.strip("\r\n").split("\t")
        ident = cells[0]
        name, sep, strong = ident.rpartition("=")
        if not sep or not strong or len(cells) < 9:
            raise ValueError(f"Unexpected STEP header at {line}")
        excluded = category.startswith("EXCLUDED")
        # The entire native identity is the key. Some uStrong values recur.
        db.execute(
            "INSERT INTO entity VALUES(?,?,?,?,?,?,?)",
            (ident, name.split("@")[0], strong, category, cells[8], line, excluded),
        )
        counts["entities"] += 1
        counts["excluded"] += excluded
        for line, raw in rows:
            cells = raw.strip("\r\n").split("\t")
            if cells[0] == "– Total":
                break
            if not cells[0].startswith("– ") or len(cells) < 5:
                raise ValueError(f"Unexpected STEP form at {line}")
            role, source, tag, translations, refs = cells[:5]
            alias = source.split("|")[0].split("@")[0]
            db.execute(
                "INSERT INTO form VALUES(?,?,?,?,?,?,?)",
                (line, ident, role[2:], alias, source, tag, translations),
            )
            counts["forms"] += 1
            ordinal = 0
            for group in refs.split(";"):
                prefix = ""
                for part in group.split(","):
                    token = part.strip()
                    if not token:
                        continue
                    if token.isdecimal() and prefix:
                        token = prefix + token
                    good = bool(STEP.fullmatch(token))
                    prefix = token.rsplit(".", 1)[0] + "." if good else ""
                    ordinal += 1
                    db.execute(
                        "INSERT INTO occurrence VALUES(?,?,?,?)",
                        (line, ordinal, token if good else None, group.strip()),
                    )
                    counts["occurrences"] += 1
                    counts["unresolved"] += not good
        else:
            raise ValueError("Missing STEP total")
    return counts


def acquire(store, key, pin, fetch):
    path = store / key
    if not path.exists():
        archived = ROOT / "dev/import-kit" / key
        if archived.is_file():
            path = archived
        elif fetch:
            for attempt in range(3):
                try:
                    with urllib.request.urlopen(pin["url"], timeout=90) as response:
                        data = response.read()
                    break
                except urllib.error.HTTPError as exc:
                    if exc.code not in (502, 503, 504) or attempt == 2:
                        raise
                    exc.close()
                    time.sleep(5 * (attempt + 1))
            if hashlib.sha256(data).hexdigest() != pin["sha256"]:
                raise ValueError("Changed source")
            path.write_bytes(data)
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != pin["sha256"]:
        raise ValueError(f"Pin mismatch for {key}")
    return data


def build(store, fetch=False):
    store = store.resolve()
    if store.is_relative_to(ROOT) and not store.is_relative_to(ROOT / ".local"):
        raise ValueError("Use .local or a private directory outside the checkout")
    pins = json.loads((ROOT / "sources/discovery.json").read_bytes())
    store.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=store) as tmp:
        path = Path(tmp) / "discovery.sqlite"
        with closing(sqlite3.connect(path)) as db, db:
            db.executescript("PRAGMA foreign_keys=ON;" + SCHEMA)
            for key, pin in pins.items():
                db.execute("INSERT INTO provenance VALUES(?,?)", (key, json.dumps(pin)))
            with zipfile.ZipFile(
                io.BytesIO(acquire(store, "open.zip", pins["open.zip"], fetch))
            ) as z:
                with z.open("cross_references.txt") as raw:
                    report = {
                        "open.zip": references(
                            db, io.TextIOWrapper(raw, encoding="utf8")
                        )
                    }
            report["TIPNR.txt"] = identities(
                db,
                io.StringIO(
                    acquire(store, "TIPNR.txt", pins["TIPNR.txt"], fetch).decode("utf8")
                ),
            )
            for key, stats in report.items():
                if not pins[key]["expected"].items() <= stats.items():
                    raise ValueError(f"Coverage changed: {stats}")
        path.replace(store / path.name)
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", type=Path, required=True)
    parser.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    print(json.dumps(build(args.store, args.fetch), indent=2))
