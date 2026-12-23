"""Reconcile both witnesses book by book before switching the private edition."""

import json
import sqlite3
from uuid import uuid4
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from .readings import Book, from_xml, reconcile, usj, xml_books
from .references import resolve
from .search import index_snapshot
from .updates import changes, fingerprint, previous, reuse


def store_book(db: sqlite3.Connection, snapshot: str, position: int, book: Book):
    code = book.code
    ids = ["segment:" + uuid4().hex for _ in book.verses]
    db.execute("INSERT INTO books VALUES (?,?,?)", (snapshot, code, position))
    db.executemany(
        "INSERT INTO book_aliases VALUES (?,?,?)",
        [(snapshot, code, alias) for alias in sorted({code, *book.aliases}) if alias],
    )
    db.executemany(
        "INSERT INTO segments VALUES (?,?,?,?,?,?,?)",
        [
            (snapshot, code, ids[i], v.chapter, v.label, i, v.body)
            for i, v in enumerate(book.verses)
        ],
    )
    db.executemany(
        "INSERT INTO notes VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
        [
            (
                snapshot,
                code,
                i,
                ids[n.index] if n.index is not None else None,
                n.chapter,
                n.offset,
                n.kind,
                n.text,
                n.usfm_origin,
                n.origin,
                json.dumps(n.targets),
                json.dumps(n.citations),
            )
            for i, n in enumerate(book.notes)
        ],
    )
    db.execute(
        "INSERT OR REPLACE INTO book_checks VALUES(?,?,?,?,?,?,?,?,NULL)",
        (
            snapshot,
            code,
            len(book.verses),
            len(ids),
            len({v.chapter for v in book.verses}),
            len(book.notes),
            sum(not v.body for v in book.verses),
            json.dumps(book.diagnostics),
        ),
    )


def ingest(db, snapshot, usfm, usfx, report):
    if report["problems"]:
        raise ValueError("Resolve inventory problems before import")
    old = previous(db, snapshot)
    members = {
        f["books"][0]["code"]: f["name"]
        for f in report["usfm"]["files"]
        if f["kind"] == "scripture"
    }
    expected = report["usfm"]["expected"]
    ready = {
        r[0]
        for r in db.execute(
            "SELECT book FROM book_checks WHERE snapshot_id=? AND error IS NULL",
            (snapshot,),
        )
    }
    with ZipFile(usfm) as z, ZipFile(usfx) as x:
        collections = [
            f["name"] for f in report["usfx"]["files"] if f["kind"] == "collection"
        ]
        position = 0
        for name in collections:
            with x.open(name) as stream:
                for node in xml_books(stream):
                    code = node.attrib["id"]
                    if code not in expected:
                        with db:
                            db.executemany(
                                "INSERT OR REPLACE INTO auxiliary_notes VALUES (?,?,?,?)",
                                (
                                    (
                                        snapshot,
                                        code,
                                        i,
                                        ET.tostring(note, encoding="unicode"),
                                    )
                                    for i, note in enumerate(
                                        n for n in node.iter() if n.tag in ("f", "x")
                                    )
                                ),
                            )
                        continue
                    position += 1
                    if code in ready:
                        continue
                    try:
                        raw = z.read(members[code])
                        pair = fingerprint(raw, node)
                        with db:
                            copied = reuse(
                                db, old, snapshot, code, position, pair, expected[code]
                            )
                            if not copied:
                                book = reconcile(
                                    usj(raw.decode("utf-8-sig")),
                                    from_xml(node),
                                    expected[code],
                                )
                                store_book(db, snapshot, position, book)
                            db.execute(
                                "INSERT INTO book_inputs VALUES (?,?,?,?)",
                                (snapshot, code, pair, old if copied else None),
                            )
                        ready.add(code)
                    except (
                        ValueError,
                        KeyError,
                        IndexError,
                        sqlite3.IntegrityError,
                    ) as exc:
                        with db:
                            db.execute(
                                "INSERT OR REPLACE INTO book_checks VALUES(?,?,?,0,0,0,0,'[]',?)",
                                (snapshot, code, expected[code], str(exc)),
                            )
                        print(f"{code} quarantined: {str(exc)[:160]}", flush=True)
    if ready != set(expected):
        return False
    with db:
        resolve(db, snapshot)
        index_snapshot(db, snapshot)
        changes(db, old, snapshot)
        db.execute(
            """INSERT INTO active_snapshots
            SELECT source_id,id FROM snapshots WHERE id=?
            ON CONFLICT(source_id) DO UPDATE SET snapshot_id=excluded.snapshot_id""",
            (snapshot,),
        )
    return True
