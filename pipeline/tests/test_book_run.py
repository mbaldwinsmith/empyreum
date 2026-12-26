import json
from contextlib import closing

import pytest
from test_ingest import run_import

from empyreum.book_run import queue, run
from empyreum.database import connect
from empyreum.research import investigate


def test_repeatable_queue_and_evidence_states(tmp_path):
    run_import(tmp_path)
    first, counts = run(tmp_path, "synthetic", "QQA")
    assert counts == dict(proposed=2, verified=0, challenged=0, unresolved=0)
    assert run(tmp_path, "synthetic", "QQA")[0] == first
    records = json.loads(first.read_bytes())["records"]
    assert [r["evidence"]["method"] for r in records] == ["tag", "inherited"]
    assert records[0]["revision"] != records[1]["revision"]
    with closing(connect(tmp_path / "catalogue.sqlite")) as db, db:
        db.execute("PRAGMA query_only=ON")
        assert queue(db, "synthetic", "QQA")["counts"] == counts
        db.execute("PRAGMA query_only=OFF")
        assert db.execute("SELECT count(*) FROM investigations").fetchone() == (2,)
        assert not db.execute("SELECT * FROM decisions").fetchall()
        for i, record in enumerate(records):
            task = record["task"]
            packet = investigate(db, "packet", task)
            assert "proposal" not in packet
            check = dict(
                verifier="B",
                reading="test",
                speaker="editor",
                attribution="fixture",
                numbering="local",
                indirect=False,
                missing=False,
                origin_quote="Before",
                target_quote=["First", "Last"][i],
            )
            comparison = investigate(db, "read", task, check)
            assert comparison["proposal"]["verb"] == "refers to"
            assert queue(db, "synthetic", "QQA")["records"][i]["state"] == "proposed"
            investigate(
                db,
                "critique",
                task,
                dict(
                    critic="C",
                    objection="check",
                    wording="test",
                    reason="fixture",
                    result=["submit", "revise"][i],
                ),
            )
        assert queue(db, "synthetic", "QQA")["counts"] == dict(
            proposed=0, verified=1, challenged=1, unresolved=0
        )
        db.execute("UPDATE notes SET usfx_origin='9:9' WHERE book='QQA'")
        assert queue(db, "synthetic", "QQA")["counts"]["unresolved"] == 2
        with pytest.raises(ValueError, match="outside"):
            queue(db, "synthetic", "ABC")
        assert not db.execute("SELECT * FROM decisions").fetchall()
    assert run(tmp_path, "synthetic", "QQA")[0] != first
    assert json.loads(first.read_bytes())["counts"] == counts
