"""Opt-in checks against the registered English imports and private proposals."""

import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path

import pytest

from empyreum.acquire import ADAPTER
from empyreum.registry import load_registry
from empyreum.search import lookup, verify_index

ROOT = Path(__file__).resolve().parents[1]
READINGS = json.loads((ROOT / "tests/fixtures/readings.json").read_bytes())


@pytest.fixture(scope="module")
def db():
    path = Path(os.environ.get("EMPYREUM_STORE", ROOT / ".local")) / "catalogue.sqlite"
    with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        db.execute("BEGIN")
        yield db


def test_all_registered_books(db):
    assert not db.execute("PRAGMA foreign_key_check").fetchall()
    for source, edition in load_registry(ROOT / "sources/editions.json").items():
        [(key, manifest, adapter, raw)] = db.execute(
            """
            SELECT a.snapshot_id,manifest,adapter,report FROM active_snapshots a
            JOIN snapshots s ON a.snapshot_id=s.id AND a.source_id=s.source_id
            JOIN inventories i ON s.id=i.snapshot_id WHERE a.source_id=?
            """,
            (source,),
        )
        assert json.loads(manifest) == edition.model_dump()
        assert adapter == ADAPTER
        report = json.loads(raw)
        assert not report["problems"]
        expected = report["usfm"]["expected"]
        assert expected == report["usfx"]["expected"]
        checks = db.execute(
            """
            SELECT book,stored,chapters,empty_count,note_count FROM book_checks
            WHERE snapshot_id=? AND error IS NULL AND expected=stored""",
            (key,),
        ).fetchall()
        assert {row[0]: row[1] for row in checks} == expected
        totals = db.execute(
            """
            SELECT book,count(*),count(distinct chapter),sum(body=''),
              (SELECT count(*) FROM notes n WHERE n.snapshot_id=s.snapshot_id AND n.book=s.book)
            FROM segments s WHERE snapshot_id=? GROUP BY book""",
            (key,),
        ).fetchall()
        assert sorted(checks) == sorted(totals)
        assert not db.execute(
            """
            SELECT s.book,chapter,label FROM segments s WHERE snapshot_id=? AND body=''
            AND NOT EXISTS (SELECT 1 FROM notes n WHERE n.snapshot_id=s.snapshot_id
              AND n.segment_id=s.id AND n.body<>'')""",
            (key,),
        ).fetchall()
        verify_index(db, key)
        columns = "book,ordinal,part,origin,target"
        assert set(
            db.execute(f"SELECT {columns} FROM neighbours WHERE snapshot_id=?", (key,))
        ) == set(
            db.execute(
                f"SELECT {columns} FROM reference_members WHERE snapshot_id=? AND origin IS NOT NULL",
                (key,),
            )
        )
        print(source, len(checks), "books,", sum(expected.values()), "records")


def test_local_readings(db):
    for source, book, chapter, label, fragment in READINGS["text"]:
        [hit] = lookup(db, source, address=(book, chapter, label))
        assert fragment.casefold() in hit["text"].casefold(), (
            source,
            book,
            chapter,
            label,
        )
    [preceding] = lookup(db, "eng-Brenton", address=("GEN", "31", "50"))
    [split] = lookup(db, "eng-Brenton", address=("GEN", "31", "50a"))
    assert preceding["id"] != split["id"]


def test_proposed_invocations(db):
    for row in READINGS["invocations"]:
        source, book, chapter = row["source"], row["book"], row["chapter"]
        for word, label in row.items():
            if word in {"source", "book", "chapter"}:
                continue
            [(b, c, v, body, evidence)] = db.execute(
                """
                SELECT s.book,s.chapter,s.label,s.body,p.evidence FROM proposals p
                JOIN active_snapshots USING(snapshot_id)
                JOIN alignment_spans a USING(snapshot_id,passage_id)
                JOIN segments s ON a.snapshot_id=s.snapshot_id AND s.id=a.segment_id
                WHERE source_id=? AND p.passage_id=?""",
                (source, "passage:" + word),
            )
            assert (b, c, v) == (book, chapter, label)
            assert word in body.casefold() and evidence.strip()


def test_note_both_directions(db):
    note = READINGS["note"]

    def read(address):
        [hit] = lookup(db, note["source"], address=address.split("."))
        return hit

    def display(address):
        return "{} {}:{}".format(*address.split("."))

    origin = read(note["origin"])
    assert {link["reference"] for link in origin["outgoing"]} == {
        display(t) for t in note["targets"]
    }
    for target in note["targets"]:
        assert any(
            link["reference"] == display(note["origin"])
            and link["note"] in origin["notes"]
            for link in read(target)["incoming"]
        )


def test_every_book_boundary(db):
    """Exercise the actual FTS tokenizer as well as the stored search rows."""
    for source in load_registry(ROOT / "sources/editions.json"):
        for key, book in db.execute(
            "SELECT snapshot_id,code FROM books JOIN active_snapshots USING(snapshot_id) WHERE source_id=?",
            (source,),
        ):
            for order in ("ASC", "DESC"):
                [(sid, chapter, label, body)] = db.execute(
                    f"""SELECT id,chapter,label,body FROM segments WHERE snapshot_id=? AND book=?
                    AND body<>'' ORDER BY position {order} LIMIT 1""",
                    (key, book),
                )
                hits = lookup(db, source, address=(book, chapter, label))
                assert sid in {hit["id"] for hit in hits}, (
                    source,
                    book,
                    chapter,
                    label,
                )
                # Common phrases can occur more than 20 times. Probe the underlying
                # index directly to avoid the interactive result limit.
                phrase = '"' + body.replace('"', '""') + '"'
                assert db.execute(
                    """SELECT segment_id FROM segment_search WHERE snapshot_id=?
                    AND segment_id=? AND segment_search MATCH ?""",
                    (key, sid, phrase),
                ).fetchall() == [(sid,)], (source, book, chapter, label)


def test_complete_private_reading_bundle(db):
    from pydantic import TypeAdapter

    from empyreum.bundle import Profile, build

    profiles = TypeAdapter(list[Profile]).validate_json(
        (ROOT / "sources/reading-editions.json").read_bytes()
    )
    bundle = build(
        Path(os.environ.get("EMPYREUM_STORE", ROOT / ".local")),
        profiles,
        load_registry(ROOT / "sources/editions.json"),
    )
    for edition in bundle.editions:
        key = edition.source.snapshot
        rows = db.execute(
            """
            SELECT s.book,chapter,label,id,body FROM segments s JOIN books b
              ON s.snapshot_id=b.snapshot_id AND s.book=b.code
            WHERE s.snapshot_id=? ORDER BY b.position,s.position""",
            (key,),
        )
        exported = (
            (book.code, ch.label, v)
            for book in edition.books
            for ch in book.chapters
            for v in ch.verses
        )
        for (book, ch, v), (code, chapter, label, sid, body) in zip(
            exported, rows, strict=True
        ):
            assert (book, ch, v.label, v.id) == (code, chapter, label, sid)
            if body:
                assert v.kind == "text" and v.text == body
            else:
                assert v.kind == "publisher-note"
                assert v.text == "\n".join(
                    n[0]
                    for n in db.execute(
                        "SELECT body FROM notes WHERE snapshot_id=? AND segment_id=? ORDER BY ordinal",
                        (key, sid),
                    )
                )


def test_private_study_references(db):
    from collections import Counter

    from pydantic import TypeAdapter

    from empyreum.bundle import Profile
    from empyreum.study import study

    profiles = TypeAdapter(list[Profile]).validate_json(
        (ROOT / "sources/reading-editions.json").read_bytes()
    )
    profiles.append(
        Profile.model_validate_json((ROOT / "sources/comparison.json").read_bytes())
    )
    result = study(
        Path(os.environ.get("EMPYREUM_STORE", ROOT / ".local")),
        profiles,
        load_registry(ROOT / "sources/editions.json"),
    )
    for edition in result.readings.editions:
        key = edition.source.snapshot
        refs = [r for r in result.references if r.edition == edition.source.id]
        pairs = Counter((r.origin, t) for r in refs for t in r.targets)
        assert pairs == Counter(
            db.execute(
                "SELECT origin,target FROM neighbours WHERE snapshot_id=?", (key,)
            )
        )
        assert Counter((r.origin, r.printed, r.note) for r in refs) == Counter(
            db.execute(
                """SELECT segment_id,printed,body FROM notes JOIN note_links
            USING(snapshot_id,book,ordinal) WHERE snapshot_id=? AND segment_id IS NOT NULL""",
                (key,),
            )
        )
        print(edition.source.id, len(refs), "citations,", sum(pairs.values()), "pairs")
