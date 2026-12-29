"""C10. Run with a clean Vite build and the complete local import. No publication."""
import argparse
import json
import shutil
import sqlite3
import tempfile
from pathlib import Path
from unittest.mock import patch

from empyreum import alpha
from empyreum.alpha import ROOT, digest, reading_collections


def export(shell, dest, store, forbidden):
    dest.mkdir()
    shutil.copytree(shell / "assets", dest / "assets")
    shutil.copy(shell / "index.html", dest)
    html, marker, script, listings, bundle = reading_collections(store, dest)
    (dest / "index.html").write_text(html.replace(marker, script))
    counts = {}
    for listing, edition in zip(listings, bundle.editions, strict=True):
        folder = dest / "scripture" / edition.source.snapshot.split(":")[1]
        contents = (folder / "search.json").read_bytes()
        assert digest(contents) == listing["search"]
        chapters = iter(json.loads(contents))
        approved = {v.id: v.text for b in edition.books for c in b.chapters
                    for v in c.verses if v.kind == "text"}
        indexed = {}
        for book in json.loads((folder / "index.json").read_bytes()):
            for _, fields, _ in book[3]:
                for (key, _, gap), text in zip(fields, next(chapters), strict=True):
                    if gap:
                        assert not text
                    else:
                        assert "segment:" + key not in indexed
                        indexed["segment:" + key] = text
        assert next(chapters, None) is None and indexed == approved
        counts[edition.source.id] = len(indexed)
    hashes = {}
    for path in dest.rglob("*"):
        if path.is_file():
            raw = path.read_bytes()
            assert not any(value.encode() in raw for value in forbidden), path
            hashes[str(path.relative_to(dest))] = digest(raw)
    print(counts, len(hashes), "files", flush=True)
    return hashes


def run(store, shell, work):
    private = work / "store"
    private.mkdir()
    shutil.copytree(store / "archives", private / "archives")
    canary = "private-marker-9dc122a0"
    with sqlite3.connect((store / "catalogue.sqlite").as_uri() + "?mode=ro", uri=True) as src, sqlite3.connect(
        private / "catalogue.sqlite"
    ) as copy:
        src.backup(copy)
        copy.execute("CREATE TABLE private_review(note TEXT)")
        copy.execute("INSERT INTO private_review VALUES (?)", (canary,))
    assert export(shell, work / "first", private, [canary]) == export(
        shell, work / "second", private, [canary])
    pins = work / "sources" / "alpha"
    shutil.copytree(ROOT / "sources", pins.parent)
    record = pins / "decisions-29.json"
    decision = json.loads(record.read_bytes())
    row, = [r for r in json.loads((pins / "witnesses-29.json").read_bytes())["items"]
            if r["code"] == "M3"]
    decision["withdrawn"].append(row["revision"])
    record.write_text(json.dumps(decision))
    with patch.object(alpha, "PINS", pins):
        hashes = export(shell, work / "held", private,
                        [canary, row["revision"], row["id"], row["claim"]])
        assert "offline/song.pack" not in hashes
        archive = next((private / "archives").glob("*"))
        archive.write_bytes(b"changed")
        try:
            alpha.authorised(private)
        except ValueError as exc:
            assert "Source archive changed" in str(exc)
        else:
            raise AssertionError("Changed archive was accepted")
    print("Identical exports, withdrawal, stale input and private-marker checks passed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", type=Path, required=True)
    parser.add_argument("--shell", type=Path, default=ROOT / "web/dist")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        run(args.store.resolve(), args.shell, Path(tmp))
