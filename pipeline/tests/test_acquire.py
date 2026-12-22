import hashlib
import io
import json
from contextlib import closing
from pathlib import Path

import pytest

from empyreum.acquire import acquire
from empyreum.database import connect, migrate
from empyreum.registry import load_registry

ROOT = Path(__file__).resolve().parents[2]
REGISTER = ROOT / "sources/editions.json"


@pytest.fixture()
def db():
    with closing(connect()) as connection:
        migrate(connection)
        yield connection


@pytest.fixture()
def sample(tmp_path):
    original = next(iter(load_registry(REGISTER).values()))

    def make(fmt, data):
        file = tmp_path / (fmt + ".zip")
        file.write_bytes(data)
        return getattr(original, fmt).model_copy(
            update={"filename": file.name, "sha256": hashlib.sha256(data).hexdigest()}
        )

    return original.model_copy(
        update={"usfx": make("usfx", b"xml"), "usfm": make("usfm", b"plain")}
    )


def test_refresh_and_restore(db, tmp_path, sample):
    cache = tmp_path / "cache"
    first = acquire(db, sample, cache, local=tmp_path)
    assert first == acquire(db, sample, cache, local=tmp_path)
    assert db.execute("SELECT count(*) FROM snapshots").fetchone() == (1,)
    assert db.execute("SELECT mode FROM acquisitions").fetchall() == [
        ("local",),
        ("local",),
    ]
    (tmp_path / sample.usfx.filename).write_bytes(b"revision")
    with pytest.raises(ValueError, match="Checksum"):
        acquire(db, sample, cache, local=tmp_path)
    assert first[2].read_bytes() == b"xml"
    other = sample.model_copy(
        update={
            "usfx": sample.usfx.model_copy(
                update={"sha256": hashlib.sha256(b"revision").hexdigest()}
            )
        }
    )
    new = acquire(db, other, cache, local=tmp_path)
    assert new[0] != first[0] and first[2].read_bytes() == b"xml"
    assert db.execute("SELECT count(*) FROM snapshots").fetchone() == (2,)
    new[2].write_bytes(b"corrupted")
    with pytest.raises(ValueError, match="Damaged cache"):
        acquire(db, other, cache, local=tmp_path)


def test_interrupted_download_then_success(db, tmp_path, sample, monkeypatch):
    class Broken(io.BytesIO):
        def read(self, n):
            if self.tell():
                raise ConnectionResetError()
            return super().read(1)

    def download(url, timeout):
        assert "Empyreum" in url.get_header("User-agent")
        return (
            io.BytesIO(b"plain") if url.full_url == sample.usfm.url else Broken(b"xml")
        )

    cache = tmp_path / "cache"
    monkeypatch.setattr("empyreum.acquire.urlopen", download)
    with pytest.raises(ConnectionResetError):
        acquire(db, sample, cache, local=None)
    assert db.execute("SELECT count(*) FROM snapshots").fetchone() == (0,)
    assert [f.name for f in cache.iterdir()] == [sample.usfm.sha256]
    monkeypatch.setattr(
        "empyreum.acquire.urlopen",
        lambda url, timeout: io.BytesIO(
            b"plain" if url.full_url == sample.usfm.url else b"xml"
        ),
    )
    acquire(db, sample, cache, local=None)
    stamp, mode, adapter, data = db.execute(
        "SELECT retrieved_at,mode,adapter,manifest FROM acquisitions JOIN snapshots ON snapshots.id=acquisitions.snapshot_id"
    ).fetchone()
    assert (
        stamp
        and mode == "download"
        and adapter
        and json.loads(data) == sample.model_dump()
    )
