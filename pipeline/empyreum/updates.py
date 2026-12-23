"""Reuse reconciled books only when both source projections match."""

import hashlib
import json
from xml.etree import ElementTree as ET


def fingerprint(data, node):
    return hashlib.sha256(hashlib.sha256(data).digest() + ET.tostring(node)).hexdigest()


def previous(db, key):
    row = db.execute(
        """SELECT a.snapshot_id FROM active_snapshots a
        JOIN snapshots s USING(source_id) WHERE s.id=? AND a.snapshot_id<>?""",
        (key, key),
    ).fetchone()
    return row[0] if row else None


def reuse(db, old, key, code, position, pair, expected):
    if (
        not old
        or not db.execute(
            """
        SELECT 1 FROM book_inputs i JOIN snapshots s ON s.id=i.snapshot_id
        JOIN book_checks c USING(snapshot_id,book)
        WHERE i.snapshot_id=? AND i.book=? AND i.pair=? AND c.error IS NULL
        AND c.stored=? AND s.adapter=(SELECT adapter FROM snapshots WHERE id=?)""",
            (old, code, pair, expected, key),
        ).fetchone()
    ):
        return False
    db.execute("INSERT INTO books VALUES (?,?,?)", (key, code, position))
    for table, fields in [
        ("segments", "book,id,chapter,label,position,body"),
        ("book_aliases", "book,alias"),
        (
            "notes",
            "book,ordinal,segment_id,chapter,offset,kind,body,usfm_origin,usfx_origin,targets,citations",
        ),
        (
            "book_checks",
            "book,expected,stored,chapters,note_count,empty_count,diagnostics,error",
        ),
    ]:
        db.execute(
            f"INSERT INTO {table} SELECT ?,{fields} FROM {table} WHERE snapshot_id=? AND book=?",
            (key, old, code),
        )
    return True


def changes(db, old, key):
    if not old:
        return

    def record(kind, values):
        db.executemany(
            "INSERT OR IGNORE INTO import_changes VALUES (?,?,?,?)",
            ((old, key, kind, json.dumps(row, ensure_ascii=False)) for row in values),
        )

    def books(snapshot):
        return dict(
            db.execute(
                """SELECT code,pair FROM books b LEFT JOIN book_inputs i
            ON b.snapshot_id=i.snapshot_id AND b.code=i.book WHERE b.snapshot_id=?""",
                (snapshot,),
            )
        )

    before, after = books(old), books(key)
    affected = {
        b
        for b in before.keys() | after.keys()
        if not before.get(b) or before[b] != after.get(b)
    }
    for book in sorted(affected):
        record(
            "book",
            [
                (
                    book,
                    "removed"
                    if book not in after
                    else "added"
                    if book not in before
                    else "changed",
                )
            ],
        )
        for a, b, action in [(old, key, "previous"), (key, old, "current")]:
            record(
                action,
                db.execute(
                    """SELECT book,chapter,label FROM segments a
                WHERE snapshot_id=? AND book=? AND NOT EXISTS (
                SELECT 1 FROM segments b WHERE b.snapshot_id=? AND b.book=a.book
                AND b.chapter=a.chapter AND b.label=a.label AND b.body=a.body)""",
                    (a, book, b),
                ),
            )
    for snapshot in (old, key):
        record(
            "reference",
            (
                row[:3]
                for row in db.execute(
                    "SELECT book,ordinal,part,first_address FROM note_links WHERE snapshot_id=?",
                    (snapshot,),
                )
                if row[0] in affected or (row[3] and row[3].split(".")[0] in affected)
            ),
        )
    record(
        "proposal",
        db.execute("SELECT passage_id FROM proposals WHERE snapshot_id=?", (old,)),
    )
    record("source", db.execute("SELECT source_id FROM snapshots WHERE id=?", (key,)))
