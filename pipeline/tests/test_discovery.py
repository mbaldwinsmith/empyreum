import sqlite3
from io import StringIO
from pathlib import Path

import pytest

from empyreum.discovery import SCHEMA, acquire, build, identities, references


def database():
    db = sqlite3.connect(":memory:")
    db.executescript("PRAGMA foreign_keys=ON;" + SCHEMA)
    return db


def test_candidate_direction_native_ranges_votes_and_quarantine():
    db = database()
    counts = references(
        db,
        StringIO(
            "From Verse\tTo Verse\tVotes\n"
            "1Sam.1.2\tGen.2.4-Gen.3.2\t-3\n"
            "Gen.3.2\tunknown\t1\n"
            "Gen.1.1\tGen.1.2\t0\tforeign verse text\n"
        ),
    )
    assert counts == dict(rows=3, ranges=1, accepted=1, malformed=1, unresolved=1)
    assert db.execute("SELECT * FROM candidate WHERE line=2").fetchone() == (
        2,
        "1Sam.1.2",
        "Gen.2.4",
        "Gen.3.2",
        -3,
        "Gen.2.4-Gen.3.2",
        "accepted",
    )
    assert db.execute("SELECT line FROM issue").fetchone() == (4,)
    assert "foreign verse text" not in " ".join(db.iterdump())


def test_distinguish_namesakes_preserve_types_variants_and_ambiguous_refs():
    db = database()
    records = ["$==========Example\n"]
    for i, kind in enumerate(
        ["PERSON(s)", "PERSON(s)", "PLACE", "OTHER", "EXCLUDED OTHER"], 1
    ):
        records.append(
            f"$========== {kind}\n"
            f"Alpha@Gen.1.{i}=H1234\t\t\t\t\t\t\t\tclass\tprivate biography\n"
            "– Named\tAlpha@Gen.1.1\tH1234\tAlpha\tGen.1.1a,2; LXX.Dag.3.57,etc\n"
            "– Greek\tBeta|Alpha@Gen.1.1\tG4321\tBeta\tMatt.1.1\n"
            "– Total\n"
        )
    counts = identities(db, StringIO("".join(records)))
    assert counts == dict(
        entities=5, forms=10, occurrences=25, unresolved=5, excluded=1
    )
    assert db.execute(
        "SELECT count(distinct entity) FROM form WHERE alias='Beta'"
    ).fetchone() == (5,)
    assert db.execute("SELECT count(distinct category) FROM entity").fetchone() == (4,)
    assert db.execute(
        "SELECT address FROM occurrence ORDER BY line,ordinal LIMIT 4"
    ).fetchall() == [("Gen.1.1a",), ("Gen.1.2",), ("LXX.Dag.3.57",), (None,)]
    assert "private biography" not in " ".join(db.iterdump())
    with pytest.raises(ValueError, match="Missing STEP total"):
        identities(database(), StringIO(records[1].split("– Total")[0]))


def test_private_paths_and_pins(tmp_path):
    with pytest.raises(ValueError, match="private directory"):
        build(Path(__file__).parent)
    (tmp_path / "data").write_bytes(b"changed")
    with pytest.raises(ValueError, match="Pin mismatch"):
        acquire(tmp_path, "data", {"sha256": "0" * 64}, False)
