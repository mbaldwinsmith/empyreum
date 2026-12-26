import json
import sqlite3

import pytest

from empyreum import reception as index


def fixture(store):
    files = {
        "sample.xml": b'<ThML><DC.Rights>Public Domain</DC.Rights><div1 title="Edition" id="a"><div2 title="Letter" id="a.i">UNPUBLISHED</div2></div1></ThML>',
        "father.jsonl": index.encode(
            {"father": "Attributed via a compiler", "works": 3, "quotations": 3}
        ),
        "quotation.jsonl": b"\n".join(
            index.encode(
                dict(
                    id=i,
                    book="NEW",
                    book_name="Example",
                    chapter=2,
                    verse=i,
                    verse_end=None,
                    reference=f"Example 2:{i}",
                    father="Attributed via a compiler",
                    source_work=title,
                    quotation="UNPUBLISHED",
                    url="https://www.sermonindex.net/commentary/ecf/NEW/2/",
                )
            )
            for i, title in enumerate(["A work </script>", "", "unwanted prose"], 1)
        ),
    }
    for name, raw in files.items():
        (store / name).write_bytes(raw)
    raw = index.encode(
        [["ALT", "Sample", [], [["2", [["aaa", "1", 0], ["bbb", "2", 1]], "test"]]]]
    )
    folder = store / "scripture" / "sample"
    folder.mkdir(parents=True)
    (folder / "index.json").write_bytes(raw)
    manifest = [
        {
            "source": {"id": "edition:test", "snapshot": "snapshot:sample"},
            "index": index.digest(raw),
        }
    ]
    (store / "index.html").write_text(
        '<script type="application/json" id="scripture">'
        + json.dumps(manifest)
        + "</script>"
    )
    return dict(
        version=1,
        edition="edition:test",
        snapshot="snapshot:sample",
        editionName="Test",
        files={n: {"sha256": index.digest(raw)} for n, raw in files.items()},
        volumes={"sample": "Source"},
        shelf=[["Synod", "sample", "a.i"]],
        labels={},
        links=[],
        index={},
        aliases={"NEW": "ALT"},
        withholdWork=[3],
        index_sha256=index.digest(raw),
    )


def test_metadata_only(tmp_path):
    cfg = fixture(tmp_path)
    index.acquire(cfg, tmp_path, False)

    def make():
        return index.build(cfg, tmp_path, tmp_path, sqlite3.connect(":memory:"))

    data, report = make()
    assert (data, report) == make()
    pack = json.loads(data)
    assert pack["links"][0][2] == "Edition · Letter"
    assert not any(
        bad in data for bad in (b"UNPUBLISHED", b"unwanted prose", b"</script>")
    )
    assert pack["works"] == ["A work </script>", ""]
    assert report["blankWork"] == [2] and report["withheldWork"] == [3]
    assert report["missingRows"] == [2, 3]
    assert [row[4] for row in pack["groups"]] == ["aaa", "", ""]
    assert report["rows"] == 3 and report["labels"] == 1


@pytest.mark.parametrize(
    "problem",
    ["range", "url", "count", "digest", "snapshot", "withheld", "duplicate", "licence"],
)
def test_drift_rejected(tmp_path, problem):
    cfg = fixture(tmp_path)
    path = tmp_path / "quotation.jsonl"
    lines = list(map(json.loads, path.read_bytes().splitlines()))
    if problem == "range":
        lines[0]["verse_end"] = 5
    elif problem == "url":
        lines[1]["url"] = "https://example.com"
    elif problem == "duplicate":
        lines[1]["id"] = 1
    elif problem == "licence":
        (tmp_path / "sample.xml").write_text("<ThML/>")
    elif problem == "count":
        (tmp_path / "father.jsonl").write_bytes(b"")
    elif problem == "snapshot":
        cfg["snapshot"] = "snapshot:other"
    elif problem == "withheld":
        cfg["withholdWork"] = []
    elif problem == "digest":
        cfg["files"]["quotation.jsonl"]["sha256"] = "0" * 64
        with pytest.raises(ValueError, match="Source changed"):
            index.acquire(cfg, tmp_path, False)
        return
    path.write_bytes(b"\n".join(map(index.encode, lines)))
    with pytest.raises((sqlite3.IntegrityError, ValueError)):
        index.build(cfg, tmp_path, tmp_path, sqlite3.connect(":memory:"))


def test_only_approved_release(tmp_path):
    import gzip
    from shutil import copyfile

    pins = index.ROOT / "sources/alpha"
    for name in ("reception-release.json", "reception.json.gz"):
        copyfile(pins / name, tmp_path / name)
    release = tmp_path / "reception-release.json"
    entry = json.loads(release.read_bytes())
    payload = tmp_path / "reception.json.gz"
    data = json.loads(gzip.decompress(payload.read_bytes()))
    site = tmp_path / "site"
    site.mkdir()
    catalogue = [
        {
            "source": {"id": data["edition"], "snapshot": data["snapshot"]},
            "index": entry["index"],
        }
    ]
    assert entry["accepted"] in index.release(tmp_path, site, catalogue)
    [artifact] = site.iterdir()
    assert index.digest(artifact.read_bytes()) == entry["accepted"]
    artifact.unlink()
    release.write_bytes(index.encode({**entry, "withdrawn": [entry["accepted"]]}))
    with pytest.raises(ValueError, match="active"):
        index.release(tmp_path, site, catalogue)
    release.write_bytes(index.encode(entry))
    payload.write_bytes(gzip.compress(index.encode({**data, "private": "marker"})))
    with pytest.raises(ValueError, match="Unapproved"):
        index.release(tmp_path, site, catalogue)
    assert not list(site.iterdir())
