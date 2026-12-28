"""Private OpenBible index. A structural candidate is never a verified match."""

import argparse
import io
import json
import re
import sqlite3
import tempfile
import zipfile
from collections import Counter, defaultdict
from contextlib import closing
from pathlib import Path

from .discovery import ROOT, SCHEMA, acquire, references
from .registry import load_registry

INDEX = """
CREATE TABLE caution(book TEXT, chapter TEXT, rule_line INTEGER,
                     PRIMARY KEY(book,chapter,rule_line)) WITHOUT ROWID;
CREATE TABLE native(n INTEGER PRIMARY KEY, edition TEXT, snapshot TEXT, segment TEXT,
                    book TEXT, chapter TEXT, label TEXT, readable INTEGER,
                    UNIQUE(snapshot, segment), UNIQUE(edition, book, chapter, label));
CREATE TABLE resolution(edition TEXT, line INTEGER REFERENCES candidate(line),
    state TEXT NOT NULL, origin INTEGER REFERENCES native(n),
    first INTEGER REFERENCES native(n), last INTEGER REFERENCES native(n),
    PRIMARY KEY(edition,line)) WITHOUT ROWID;
CREATE TABLE inbound(member INTEGER REFERENCES native(n), line INTEGER REFERENCES candidate(line),
                     origin INTEGER NOT NULL REFERENCES native(n),
                     PRIMARY KEY(member,line)) WITHOUT ROWID;
CREATE TABLE coverage(edition TEXT, book TEXT, segments INTEGER, texts INTEGER,
    openbible TEXT, publisher_parts INTEGER, located_parts INTEGER,
    PRIMARY KEY(edition,book)) WITHOUT ROWID;
"""
# Native keys are internal to this build. Durable references use snapshot + segment.
LOOKUP = """
CREATE INDEX outbound ON resolution(origin,line) WHERE state='candidate';
CREATE INDEX by_origin ON inbound(origin,line);
CREATE VIEW adjacent AS
SELECT m.edition,i.line,i.origin,i.member AS target
FROM inbound i JOIN native m ON m.n=i.member;
"""


def cautions(text, expected):
    """Use both sides as vetoes. Never apply a conditional STEP rule untested."""
    lines = [line.rstrip() for line in text.splitlines()]
    start = lines.index("#DataStart(Expanded)") + 1
    stop = lines.index("#DataEnd(Expanded)", start)
    if not lines[start].startswith("SourceType\tSourceRef\tStandardRef\tAction"):
        raise ValueError("Unexpected STEP numbering header")
    flags = defaultdict(set)
    count = 0
    for i in range(start + 1, stop):
        if not lines[i] or lines[i].startswith(("'==", "#")):
            continue
        fields = lines[i].split("\t")
        if len(fields) < 4 or not fields[3]:
            raise ValueError(f"Unexpected STEP row {i + 1}")
        count += 1
        for field in fields[1:3]:
            match = re.match(r"^(\w+)\.(\w+):", field)
            if not match:
                raise ValueError(f"Unknown numbering at line {i + 1}")
            book = match[1].upper()
            for chapter in re.findall(r"(?:^|[.;\s-])(\w+):", field):
                flags[book, chapter].add(i + 1)
    if count != expected:
        raise ValueError(f"Expected {expected} STEP rows, read {count}")
    return flags


def index_edition(db, source, edition, pin, mapping, warnings, audit):
    snap = pin["snapshot"]
    if source.execute(
        "SELECT snapshot_id FROM active_snapshots WHERE source_id=?", (edition,)
    ).fetchone() != (snap,):
        raise ValueError(f"Stale or missing snapshot for {edition}")
    native = {}
    count = Counter()
    texts = Counter()
    chapters = defaultdict(list)
    seq = []
    for book, ch, label, sid, readable in source.execute(
        """SELECT book,chapter,label,id,trim(body)<>'' FROM segments
           WHERE snapshot_id=? ORDER BY book,position""",
        (snap,),
    ):
        n = db.execute(
            "INSERT INTO native VALUES(NULL,?,?,?,?,?,?,?)",
            (edition, snap, sid, book, ch, label, readable),
        ).lastrowid
        count[book] += 1
        texts[book] += readable
        native[book, ch, label] = (n, len(seq), readable)
        seq.append((book, ch, label, readable))
        chapters[book, ch].append(label)
    if len(native) != pin["segments"] or len(count) != pin["books"]:
        raise ValueError(f"Incomplete edition {edition}")
    for book in sorted(count.keys() | set(audit)):
        parts, located = source.execute(
            """SELECT count(*),count(*) FILTER(WHERE state='located')
            FROM note_links WHERE snapshot_id=? AND book=?""",
            (snap, book),
        ).fetchone()
        scope = (
            "absent"
            if book not in count
            else "in-source"
            if book in mapping.values()
            else "outside-source"
        )
        db.execute(
            "INSERT INTO coverage VALUES(?,?,?,?,?,?,?)",
            (edition, book, count[book], texts[book], scope, parts, located),
        )

    # Reject any chapter with split, skipped, reordered or bridged labels.
    unsafe = {
        k
        for k, labels in chapters.items()
        if any(str(i) != v for i, v in enumerate(labels, 1))
    }
    address = {}
    for (addr,) in db.execute(
        "SELECT origin FROM candidate UNION SELECT first FROM candidate UNION SELECT last FROM candidate"
    ):
        pieces = addr.split(".")
        if len(pieces) != 3 or pieces[0] not in mapping:
            address[addr] = ("unknown-code", None, None, None)
            continue
        book, ch, verse = mapping[pieces[0]], *pieces[1:]
        key = book, ch
        n, pos, readable = native.get((book, ch, verse), (None, None, False))
        state = None
        if book not in count:
            state = "absent-book"
        elif key in warnings:
            state = "numbering-review"
        elif key in unsafe or not ch.isdecimal():
            state = "irregular-chapter"
        elif not n:
            state = "missing-label"
        elif not readable:
            state = "note-only"
        address[addr] = (state, n, pos, book)

    def project():
        for line, origin, first, last, parsed in db.execute(
            "SELECT line,origin,first,last,status FROM candidate ORDER BY line"
        ):
            x, o, _, _ = address[origin]
            y, a, i, book = address[first]
            z, b, j, end = address[last]
            reason = x or y or z
            if parsed != "accepted":
                reason = "unparsed"
            elif book != end:
                reason = "cross-book"
            elif not reason and i > j:
                reason = "reversed"
            elif not reason and i != j:
                # Both endpoints alone cannot certify the intervening verses.
                previous = int(seq[i][1])
                for _, ch, _, body in seq[i : j + 1]:
                    if (book, ch) in warnings:
                        reason = "numbering-review"
                    elif (
                        (book, ch) in unsafe
                        or not ch.isdecimal()
                        or int(ch) not in (previous, previous + 1)
                    ):
                        reason = "irregular-chapter"
                    elif not body:
                        reason = "note-only"
                    if reason:
                        break
                    previous = int(ch)
            yield edition, line, reason or "candidate", o, a, b

    db.executemany("INSERT INTO resolution VALUES(?,?,?,?,?,?)", project())
    # A range shares its original line, votes and direction for every reverse lookup.
    db.execute(
        """INSERT INTO inbound
        SELECT n.n,r.line,r.origin FROM resolution r CROSS JOIN native n NOT INDEXED ON n.n BETWEEN r.first AND r.last
        WHERE r.edition=? AND r.state='candidate' AND n.edition=r.edition""",
        (edition,),
    )
    return dict(
        db.execute(
            "SELECT state,count(*) FROM resolution WHERE edition=? GROUP BY state",
            (edition,),
        )
    )


def build(catalogue: Path, store: Path, fetch=False):
    store = store.resolve()
    if store.is_relative_to(ROOT) and not store.is_relative_to(ROOT / ".local"):
        raise ValueError("Choose a private store")
    store.mkdir(parents=True, exist_ok=True)
    config = json.loads((ROOT / "sources/numbering.json").read_bytes())
    pin = json.loads((ROOT / "sources/discovery.json").read_bytes())["open.zip"]
    mapping = config["osisToUsfm"]
    if (
        config["version"] != 1
        or set(config["editions"]) != set(load_registry(ROOT / "sources/editions.json"))
        or len(set(mapping.values())) != len(mapping)
    ):
        raise ValueError("Check numbering register")
    tv = config["tvTms"]
    warnings = cautions(
        acquire(store, "TVTMS.txt", tv, fetch).decode("utf-8-sig"), tv["expected"]
    )
    uri = (catalogue / "catalogue.sqlite").resolve().as_uri() + "?mode=ro"
    with (
        tempfile.TemporaryDirectory(dir=store) as tmp,
        closing(sqlite3.connect(uri, uri=True)) as source,
    ):
        source.execute("BEGIN")
        path = Path(tmp) / "concordance.sqlite"
        with closing(sqlite3.connect(path)) as db, db:
            db.executescript("PRAGMA foreign_keys=ON;" + SCHEMA + INDEX)
            for name, metadata in [("open.zip", pin), ("numbering.json", config)]:
                db.execute(
                    "INSERT INTO provenance VALUES(?,?)", (name, json.dumps(metadata))
                )
            with zipfile.ZipFile(
                io.BytesIO(acquire(store, "open.zip", pin, fetch))
            ) as z:
                with z.open("cross_references.txt") as raw:
                    stats = references(db, io.TextIOWrapper(raw, encoding="utf8"))
            if stats != pin["expected"]:
                raise ValueError("Changed candidate coverage")
            db.executemany(
                "INSERT INTO caution VALUES(?,?,?)",
                (
                    (b, c, i)
                    for (b, c), lines in warnings.items()
                    for i in sorted(lines)
                ),
            )
            report = {}
            for edition, record in config["editions"].items():
                counts = index_edition(
                    db, source, edition, record, mapping, warnings, config["auditBooks"]
                )
                if sum(counts.values()) != stats["rows"] - stats["malformed"]:
                    raise ValueError("Incomplete resolution")
                report[edition] = counts
            db.executescript(LOOKUP)
            if db.execute(
                "SELECT (SELECT count(*) FROM inbound) != sum(last-first+1) FROM resolution WHERE state='candidate'"
            ).fetchone()[0]:
                raise ValueError("Range membership mismatch")
        path.replace(store / path.name)
    return report


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--catalogue", required=True, type=Path)
    p.add_argument("--store", required=True, type=Path)
    p.add_argument("--fetch", action="store_true")
    args = p.parse_args()
    print(json.dumps(build(args.catalogue, args.store, args.fetch), indent=2))
