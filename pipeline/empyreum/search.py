"""Private reading and evidence checks. Queries never switch snapshots implicitly."""

import argparse
import json
import sqlite3
import unicodedata
from contextlib import closing
from pathlib import Path


def normalise(name):
    return " ".join(
        unicodedata.normalize("NFC", name).casefold().replace(".", "").split()
    )


def index_snapshot(db, key):
    db.execute("DELETE FROM lookup_names WHERE snapshot_id=?", (key,))
    db.executemany(
        "INSERT OR IGNORE INTO lookup_names VALUES (?,?,?)",
        (
            (key, normalise(alias), code)
            for code, alias in db.execute(
                "SELECT book,alias FROM book_aliases WHERE snapshot_id=?", (key,)
            )
        ),
    )
    # Rewriting unchanged FTS rows accumulates delete markers and shifts rank.
    # Keep only live editions in the FTS corpus. History stays in segments.
    db.execute(
        """DELETE FROM segment_search WHERE snapshot_id IN (
        SELECT a.snapshot_id FROM active_snapshots a JOIN snapshots s USING(source_id)
        WHERE s.id=? AND a.snapshot_id<>?)""",
        (key, key),
    )
    if not db.execute(
        "SELECT 1 FROM segment_search WHERE snapshot_id=? LIMIT 1", (key,)
    ).fetchone():
        db.execute(
            """INSERT INTO segment_search SELECT snapshot_id,id,body
            FROM segments WHERE snapshot_id=? AND body<>''""",
            (key,),
        )
    db.execute(
        """INSERT INTO neighbours SELECT snapshot_id,origin,target,book,ordinal,part
        FROM reference_members WHERE snapshot_id=? AND origin IS NOT NULL""",
        (key,),
    )
    verify_index(db, key)


def verify_index(db, key):
    actual = "SELECT segment_id,body FROM segment_search WHERE snapshot_id=?"
    expected = "SELECT id,body FROM segments WHERE snapshot_id=? AND body<>''"
    for a, b in ((actual, expected), (expected, actual)):
        if db.execute(f"{a} EXCEPT {b} LIMIT 1", (key, key)).fetchone():
            raise ValueError("Indexed text or segment identity differs from source")
    count = db.execute(
        "SELECT count(*),count(distinct segment_id) FROM segment_search WHERE snapshot_id=?",
        (key,),
    ).fetchone()
    if count[0] != count[1]:
        raise ValueError("Duplicate search rows")


def lookup(db, source, *, phrase=None, address=None):
    row = db.execute(
        "SELECT snapshot_id FROM active_snapshots WHERE source_id=?", (source,)
    ).fetchone()
    if row is None:
        raise ValueError("No complete import for this edition")
    key = row[0]
    if address is not None:
        book, chapter, label = address
        rows = db.execute(
            """SELECT id,s.book,chapter,label,body FROM segments s
            JOIN lookup_names USING(snapshot_id,book) WHERE snapshot_id=? AND name=? AND chapter=? AND label=?""",
            (key, normalise(book), chapter, label),
        )
    elif phrase and phrase.strip():
        query = '"' + phrase.replace('"', '""') + '"'
        rows = db.execute(
            """SELECT s.id,s.book,s.chapter,s.label,s.body FROM segment_search f
            JOIN segments s ON s.id=f.segment_id AND s.snapshot_id=f.snapshot_id
            WHERE f.snapshot_id=? AND segment_search MATCH ? ORDER BY rank,s.book,s.position LIMIT 20""",
            (key, query),
        )
    else:
        raise ValueError("Enter a reference or a non-empty phrase")
    results = []
    for sid, book, ch, label, body in rows:
        record = dict(id=sid, book=book, chapter=ch, label=label, text=body)
        for direction, endpoint, other in [
            ("outgoing", "origin", "target"),
            ("incoming", "target", "origin"),
        ]:
            record[direction] = [
                dict(reference=f"{b} {c}:{v}", method=m, note=n)
                for b, c, v, m, n in db.execute(
                    f"""
                SELECT s.book,s.chapter,s.label,l.method,n.body FROM neighbours g
                JOIN note_links l USING(snapshot_id,book,ordinal,part)
                JOIN notes n USING(snapshot_id,book,ordinal)
                JOIN segments s ON s.snapshot_id=g.snapshot_id AND s.id=g.{other}
                WHERE g.snapshot_id=? AND g.{endpoint}=? ORDER BY s.book,s.position""",
                    (key, sid),
                )
            ]
        record["notes"] = [
            r[0]
            for r in db.execute(
                "SELECT body FROM notes WHERE snapshot_id=? AND segment_id=? ORDER BY ordinal",
                (key, sid),
            )
        ]
        results.append(record)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("edition")
    parser.add_argument(
        "--store", type=Path, default=Path(__file__).resolve().parents[2] / ".local"
    )
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--phrase")
    mode.add_argument("--at", nargs=3, metavar=("BOOK", "CHAPTER", "LABEL"))
    args = parser.parse_args()
    try:
        uri = (args.store / "catalogue.sqlite").resolve().as_uri() + "?mode=ro"
        with closing(sqlite3.connect(uri, uri=True)) as db:
            db.execute("BEGIN")
            result = lookup(db, args.edition, phrase=args.phrase, address=args.at)
            print(json.dumps(result, ensure_ascii=False, indent=2))
    except (ValueError, sqlite3.Error) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
