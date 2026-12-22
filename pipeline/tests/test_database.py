from contextlib import closing

from empyreum.database import connect


def test_local_sqlite(tmp_path):
    path = tmp_path / "sample.sqlite"
    with closing(connect(path)) as db, db:
        assert db.execute("PRAGMA foreign_keys").fetchone() == (1,)
        db.execute("CREATE TABLE demo (word TEXT)")
        db.execute("INSERT INTO demo VALUES (?)", ("λόγος",))
    with closing(connect(path)) as db:
        assert db.execute("SELECT word FROM demo").fetchone() == ("λόγος",)


def test_alignment_is_ordered_and_snapshot_local(tmp_path):
    import json
    import sqlite3
    from pathlib import Path

    import pytest

    from empyreum.database import migrate

    fixture = json.loads(
        (
            Path(__file__).resolve().parents[2] / "tests/fixtures/readings.json"
        ).read_text(encoding="utf-8")
    )["split"]
    path = tmp_path / "test.db"
    with closing(connect(path)) as db, db:
        migrate(db)
        db.execute("INSERT INTO sources VALUES ('new')")
        db.execute("INSERT INTO passages VALUES ('piece')")
        for rev in ("a", "b"):
            db.execute(
                "INSERT INTO snapshots VALUES (?, 'new', ?, '1', 'now')",
                (rev, json.dumps({"rev": rev})),
            )
            db.execute("INSERT INTO books VALUES (?,?,0)", (rev, fixture["book"]))
            for i in (1, 0):
                label = "8α" if rev == "b" and i == 0 else fixture["labels"][i]
                db.execute(
                    "INSERT INTO segments VALUES (?,?,?,?,?,?,'sample')",
                    (rev, fixture["book"], str(i), fixture["chapter"], label, i),
                )
                db.execute(
                    "INSERT INTO alignment_spans VALUES ('piece',?,?,?,NULL,NULL)",
                    (rev, 1 - i, str(i)),
                )
        for sql in [
            "INSERT INTO books VALUES ('a','ZZQ',2)",
            "INSERT INTO segments VALUES ('a','ZZQ','z','4','8a',3,'duplicate')",
            "INSERT INTO alignment_spans VALUES ('piece','a',2,'missing',NULL,NULL)",
            "INSERT INTO alignment_spans VALUES ('piece','b',2,'0',2,2)",
            "INSERT INTO segments VALUES ('a','unknown','z','4','8c',3,'orphan')",
        ]:
            with pytest.raises(sqlite3.IntegrityError):
                db.execute(sql)
    with closing(connect(path)) as db:
        migrate(db)
        assert db.execute("PRAGMA foreign_key_check").fetchall() == []
        sql = """SELECT s.label FROM segments s JOIN alignment_spans a
            ON s.snapshot_id=a.snapshot_id AND s.id=a.segment_id
            WHERE a.passage_id='piece' AND a.snapshot_id=? ORDER BY """
        assert db.execute(sql + "s.position", ("a",)).fetchall() == [("8a",), ("8b",)]
        assert db.execute(sql + "a.ordinal", ("b",)).fetchall() == [("8b",), ("8α",)]
