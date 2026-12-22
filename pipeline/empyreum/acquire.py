"""Stream pinned input pairs into an immutable, checksum-addressed local cache."""

import hashlib
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen

from .registry import Archive, Edition

ADAPTER = "ebible-pair/2-usfm-grammar-3.3.0"


def cache_archive(archive: Archive, root: Path, local: Path | None) -> Path:
    # Explicit downloads always check the current publisher bytes. Never fall back
    # to a previously cached copy on failure or silently refresh the pin.
    root.mkdir(parents=True, exist_ok=True)
    target = root / archive.sha256
    digest = hashlib.sha256()
    source = (
        (local / archive.filename).open("rb")
        if local is not None
        else urlopen(
            Request(
                archive.url,
                headers={
                    "User-Agent": "Empyreum/0.1 (+https://github.com/mbaldwinsmith/empyreum)"
                },
            ),
            timeout=45,
        )
    )
    temp = None
    try:
        with source, NamedTemporaryFile(dir=root, delete=False) as out:
            temp = Path(out.name)
            while chunk := source.read(1024 * 256):
                digest.update(chunk)
                out.write(chunk)
        if digest.hexdigest() != archive.sha256:
            raise ValueError(
                f"Checksum mismatch for {archive.filename}. Review the source version."
            )
        if target.exists():
            with target.open("rb") as existing:
                if (
                    hashlib.file_digest(existing, "sha256").hexdigest()
                    != archive.sha256
                ):
                    raise ValueError(f"Damaged cache entry for {archive.filename}")
        else:
            temp.replace(target)
        return target
    finally:
        if temp is not None:
            temp.unlink(missing_ok=True)


def acquire(
    db: sqlite3.Connection, edition: Edition, root: Path, *, local: Path | None
) -> tuple[str, Path, Path]:
    """local=None requests an explicit network download. Record only verified pairs."""
    files = [cache_archive(item, root, local) for item in (edition.usfm, edition.usfx)]
    manifest = json.dumps(edition.model_dump(), sort_keys=True, ensure_ascii=False)
    key = "snapshot:" + hashlib.sha256((ADAPTER + "\n" + manifest).encode()).hexdigest()
    stamp = datetime.now(timezone.utc).isoformat()
    with db:
        db.execute(
            "INSERT INTO sources VALUES (?) ON CONFLICT(id) DO NOTHING", (edition.id,)
        )
        db.execute(
            "INSERT INTO snapshots VALUES (?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
            (key, edition.id, manifest, ADAPTER, stamp),
        )
        db.execute(
            "INSERT INTO acquisitions(snapshot_id,retrieved_at,mode) VALUES(?,?,?)",
            (key, stamp, "local" if local is not None else "download"),
        )
    return key, files[0], files[1]
