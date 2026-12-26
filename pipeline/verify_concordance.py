"""Check the full private index and publisher queue against their source fixtures."""

import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path

import pytest

from empyreum.book_run import queue
from empyreum.discovery import ROOT
from empyreum.research import investigate

STORE = Path(os.environ.get("EMPYREUM_DISCOVERY", ROOT / ".local/discovery")).resolve()
CONFIG = json.loads((ROOT / "sources/numbering.json").read_bytes())


@pytest.fixture(scope="module")
def index():
    with closing(
        sqlite3.connect((STORE / "concordance.sqlite").as_uri() + "?mode=ro", uri=True)
    ) as db:
        yield db


def test_all_rows_accounted_for(index):
    pin = json.loads((ROOT / "sources/discovery.json").read_bytes())["open.zip"]
    assert index.execute("PRAGMA foreign_key_check").fetchone() is None
    assert dict(
        index.execute("SELECT edition,count(*) FROM resolution GROUP BY edition")
    ) == {edition: pin["expected"]["rows"] for edition in CONFIG["editions"]}
    assert (
        index.execute("SELECT count(*) FROM candidate").fetchone()[0]
        == pin["expected"]["rows"]
    )
    assert (
        index.execute(
            "SELECT count(*) FROM resolution WHERE state='unknown-code'"
        ).fetchone()[0]
        == 0
    )
    for source, pin in CONFIG["editions"].items():
        assert (
            index.execute(
                "SELECT count(*) FROM native WHERE edition=? AND snapshot=?",
                (source, pin["snapshot"]),
            ).fetchone()[0]
            == pin["segments"]
        )
        rows = dict(
            index.execute(
                "SELECT book,openbible FROM coverage WHERE edition=?", (source,)
            )
        )
        for book in CONFIG["auditBooks"]:
            assert rows[book] in ("outside-source", "absent")


def test_only_complete_ranges_and_compatible_addresses(index):
    assert (
        index.execute("""SELECT 1 FROM adjacent e
        JOIN resolution r ON e.edition=r.edition AND e.line=r.line
        JOIN native a ON a.n=e.origin JOIN native b ON b.n=e.target
        WHERE r.state<>'candidate' OR a.snapshot<>b.snapshot OR r.origin<>e.origin
        OR b.n NOT BETWEEN r.first AND r.last OR a.readable=0 OR b.readable=0
        LIMIT 1""").fetchone()
        is None
    )
    assert (
        index.execute("""SELECT 1 FROM inbound i JOIN native n ON n.n=i.member OR n.n=i.origin
        WHERE EXISTS (SELECT 1 FROM caution c WHERE c.book=n.book AND c.chapter=n.chapter)
        LIMIT 1""").fetchone()
        is None
    )
    assert (
        index.execute("SELECT count(*) FROM inbound").fetchone()
        == index.execute(
            "SELECT sum(last-first+1) FROM resolution WHERE state='candidate'"
        ).fetchone()
    )


def test_two_distinct_publisher_references():
    note = json.loads((ROOT / "tests/fixtures/readings.json").read_bytes())["note"]
    source = note["source"]
    origin = source + "/" + note["origin"].replace(".", "/")
    with closing(
        sqlite3.connect((STORE / "catalogue.sqlite").as_uri() + "?mode=ro", uri=True)
    ) as db:
        # A read-only rerun fails if the queue was not prepared first.
        report = queue(db, source, note["origin"].split(".")[0])
        rows = [r for r in report["records"] if r.get("origin") == origin]
        assert [r["target"] for r in rows] == [
            source + "/" + t.replace(".", "/") for t in note["targets"]
        ]
        assert [r["evidence"]["method"] for r in rows] == ["tag", "inherited"]
        for row in rows:
            packet = investigate(db, "packet", row["task"])
            assert [s["locator"] for s in packet["sources"]] == [origin, row["target"]]
            assert "proposal" not in packet
            proposal = json.loads(
                db.execute(
                    "SELECT proposal FROM investigations WHERE id=?", (row["task"],)
                ).fetchone()[0]
            )
            assert proposal["verb"] == "refers to"
            assert json.loads(proposal["evidence"]) == row["evidence"]
