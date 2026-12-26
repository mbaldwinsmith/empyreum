import sqlite3
from io import StringIO

import pytest

from empyreum.concordance import INDEX, LOOKUP, cautions, index_edition
from empyreum.discovery import SCHEMA, references


def test_numbering_veto_uses_both_sides_and_chapter_boundaries():
    data = """#DataStart(Expanded)
SourceType\tSourceRef\tStandardRef\tAction
Greek\tQqa.1:1!b\tQqb.2:1-3:2\tConcatenation
#DataEnd(Expanded)"""
    assert cautions(data, 1) == {
        ("QQA", "1"): {3},
        ("QQB", "2"): {3},
        ("QQB", "3"): {3},
    }
    with pytest.raises(ValueError):
        cautions(data, 2)


def test_structural_ranges_withheld_gaps_and_no_cross_edition_joins():
    src = sqlite3.connect(":memory:")
    src.executescript("""
      CREATE TABLE active_snapshots(source_id, snapshot_id);
      CREATE TABLE segments(snapshot_id,book,chapter,label,id,body,position);
      CREATE TABLE note_links(snapshot_id,book,state);
    """)
    db = sqlite3.connect(":memory:")
    db.executescript("PRAGMA foreign_keys=ON;" + SCHEMA + INDEX)
    lines = [
        "A.1.1-A.2.2",
        "A.2.2-A.1.1",
        "A.1.1-B.1.1",
        "A.2.1-A.4.1",
        "B.1.1",
        "C.1.1",
        "D.1.1",
        "E.1.2",
        "X.1.2",
    ]
    references(
        db,
        StringIO(
            "From Verse\tTo Verse\tVotes\n"
            + "".join(f"A.1.1\t{x}\t-2\n" for x in lines)
        ),
    )
    mapping = {i: i for i in "ABCDE"}
    for edition in ["one", "two"]:
        src.execute("INSERT INTO active_snapshots VALUES (?,?)", (edition, edition))
        rows = [
            ("A", "1", "1", "x"),
            ("A", "1", "2", "y"),
            ("A", "2", "1", "z"),
            ("A", "2", "2", "z"),
            ("A", "3", "1", "t"),
            ("A", "4", "1", "u"),
            ("B", "1", "1", ""),
            ("C", "1", "1a", "s"),
            ("C", "1", "1b", "s"),
            ("E", "1", "1", "l"),
        ]
        src.executemany(
            "INSERT INTO segments VALUES(?,?,?,?,?,?,?)",
            ((edition, b, c, v, str(i), t, i) for i, (b, c, v, t) in enumerate(rows)),
        )
        pin = dict(snapshot=edition, books=4, segments=len(rows))
        index_edition(db, src, edition, pin, mapping, {("A", "3")}, ["D"])
    db.executescript(LOOKUP)
    assert [
        r[0]
        for r in db.execute(
            "SELECT state FROM resolution WHERE edition='one' ORDER BY line"
        )
    ] == [
        "candidate",
        "reversed",
        "cross-book",
        "numbering-review",
        "note-only",
        "irregular-chapter",
        "absent-book",
        "missing-label",
        "unknown-code",
    ]
    assert db.execute("SELECT count(*) FROM adjacent").fetchone() == (8,)
    assert db.execute(
        "SELECT edition,line,origin FROM adjacent WHERE target=3"
    ).fetchone() == ("one", 2, 1)
    assert db.execute("SELECT count(*) FROM adjacent WHERE origin=11").fetchone() == (
        4,
    )
    assert db.execute(
        "SELECT votes,raw_target FROM candidate WHERE line=2"
    ).fetchone() == (-2, lines[0])
    assert db.execute("SELECT openbible FROM coverage WHERE book='D'").fetchone() == (
        "absent",
    )
    with pytest.raises(ValueError, match="Stale"):
        index_edition(db, src, "one", pin, mapping, {}, [])
