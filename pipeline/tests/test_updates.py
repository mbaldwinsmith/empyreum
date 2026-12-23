from contextlib import closing

from test_ingest import run_import

from empyreum.database import connect
from empyreum.search import lookup


def test_changed_book_deletions_and_incoming_references(tmp_path):
    clean = tmp_path / "clean"
    clean.mkdir()
    run_import(tmp_path, include_daniel=True)
    path = tmp_path / "catalogue.sqlite"
    with closing(connect(path)) as db, db:
        old = db.execute("SELECT snapshot_id FROM active_snapshots").fetchone()[0]
        identity = lookup(db, "synthetic", phrase="bend")[0]["id"]
        db.execute("INSERT INTO passages VALUES('passage:sample')")
        db.execute("INSERT INTO proposals VALUES('passage:sample',?,'old')", (old,))
    run_import(tmp_path, change="revision")
    run_import(tmp_path, change="revision")
    run_import(clean, change="revision")

    def read(folder):
        with closing(connect(folder / "catalogue.sqlite")) as db:
            return [
                [
                    {k: v for k, v in hit.items() if k != "id"}
                    for hit in lookup(db, "synthetic", address=r)
                ]
                for r in db.execute("""SELECT book,chapter,label FROM segments JOIN active_snapshots
                 USING(snapshot_id) ORDER BY book,position""")
            ]

    assert read(tmp_path) == read(clean)
    with closing(connect(path)) as db:
        current = db.execute("SELECT snapshot_id FROM active_snapshots").fetchone()[0]
        assert old != current
        assert db.execute(
            "SELECT book FROM book_inputs WHERE reused_from=? ORDER BY book", (old,)
        ).fetchall() == [("QQA",), ("QQC",)]
        [hit] = lookup(db, "synthetic", phrase="bend")
        assert hit["id"] == identity
        assert [r["reference"] for r in hit["outgoing"]] == ["QQB 2:4"]
        assert (
            lookup(db, "synthetic", phrase="Revised")[0]["incoming"][0]["reference"]
            == "QQA 1:1"
        )
        assert not lookup(db, "synthetic", phrase="Last")
        assert not lookup(db, "synthetic", phrase="First")
        assert not lookup(db, "synthetic", address=("DAN", "1", "1"))
        assert not db.execute(
            "SELECT * FROM proposals JOIN active_snapshots USING(snapshot_id)"
        ).fetchall()
        rows = db.execute("SELECT kind,item FROM import_changes").fetchall()
        assert ("previous", '["QQB", "2", "6"]') in rows
        assert ("book", '["DAN", "removed"]') in rows
        assert ("reference", '["QQA", 0, 1]') in rows
        assert ("proposal", '["passage:sample"]') in rows

    run_import(tmp_path, include_daniel=True)
    with closing(connect(path)) as db:
        assert db.execute("SELECT snapshot_id FROM active_snapshots").fetchone() == (
            old,
        )
        assert {
            row[0]
            for row in db.execute("SELECT DISTINCT snapshot_id FROM segment_search")
        } == {old}
        assert lookup(db, "synthetic", phrase="First")
        assert not lookup(db, "synthetic", phrase="Revised")
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
