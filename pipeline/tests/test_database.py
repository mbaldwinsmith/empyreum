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
