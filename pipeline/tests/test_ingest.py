import hashlib
import json
import subprocess
import sys
from contextlib import closing
from pathlib import Path
from zipfile import ZipFile

from empyreum.database import connect

ROOT = Path(__file__).resolve().parents[2]


def run_import(
    tmp_path,
    *,
    change="",
    extra=(),
    success=True,
    source="synthetic",
    include_daniel=False,
):
    # Entirely synthetic edition. The first book links forward into the second.
    usfm = r"""\id QQA
\h Road
\c 1
\p
\v 1 Before\f + \fr 1:1 \ft See Shore 2:4 and 2:6.\f* the bend.
\v 2 A path.
"""
    xml = """<book id="QQA"><h>Road</h><c id="1"/><p><v id="1"/>Before<f><fr>1:1 </fr><ft>See <ref tgt="QQB.2.4">Shore 2:4</ref> and 2:6.</ft></f> the bend.<ve/><v id="2"/>A path.<ve/></p></book>"""
    target = r"""\id QQB
\h Shore
\c 2
\p
\v 4 First.
\v 5a Second.
\v 5b Third.
\v 6 Last.
"""
    target_xml = """<book id="QQB"><c id="2"/><p><v id="4"/>First.<ve/><v id="5a"/>Second.<ve/><v id="5b"/>Third.<ve/><v id="6"/>Last.<ve/></p></book>"""
    if change == "revision":
        target = target.replace("First.", "Revised.").replace(r"\v 6 Last.", "")
        target_xml = target_xml.replace("First.", "Revised.").replace(
            '<v id="6"/>Last.<ve/>', ""
        )
    if change == "text":
        target_xml = target_xml.replace("Second", "Lost")
    if change == "duplicate":
        target_xml = target_xml.replace("5b", "5a")
        target = target.replace("5b", "5a")
    last = r"""\id QQC
\c 1
\p
\v 1 Alone.
"""
    last_xml = '<book id="QQC"><c id="1"/><p><v id="1"/>Alone.<ve/></p></book>'
    record = dict(
        id=source,
        credit="Fixture author",
        uses="Local tests",
        terms="https://example.org/test",
        version="1",
        scope="tests",
        changes=["Created"],
    )
    books = {"a.usfm": usfm, "b.usfm": target, "z.usfm": last}
    collection = xml + target_xml + last_xml
    if include_daniel:
        books["d.usfm"] = last.replace("QQC", "DAN")
        collection += last_xml.replace("QQC", "DAN")
    for fmt, docs in [
        ("usfm", books),
        ("usfx", {"test_usfx.xml": "<usfx>" + collection + "</usfx>"}),
    ]:
        archive = tmp_path / (fmt + ".zip")
        with ZipFile(archive, "w") as z:
            for name, contents in docs.items():
                from zipfile import ZipInfo

                z.writestr(ZipInfo(name), contents)
        record[fmt] = dict(
            filename=archive.name,
            url="https://example.org/" + archive.name,
            sha256=hashlib.sha256(archive.read_bytes()).hexdigest(),
        )
    manifest = tmp_path / "source.json"
    manifest.write_text(json.dumps([record]), encoding="utf-8")
    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "empyreum",
            "--register",
            str(manifest),
            "--local",
            str(tmp_path),
            "--store",
            str(tmp_path),
            "--ingest",
            *extra,
        ],
        cwd=ROOT / "pipeline",
        capture_output=True,
        text=True,
    )
    assert result.returncode == (0 if success else 1), result.stdout + result.stderr
    return result.stdout


def test_rollback_and_restart(tmp_path):
    run_import(tmp_path)
    with closing(connect(tmp_path / "catalogue.sqlite")) as db:
        good = db.execute("SELECT snapshot_id FROM active_snapshots").fetchone()
        assert good
        ids = db.execute("SELECT id FROM segments ORDER BY id").fetchall()
        assert len(ids) == 7
        run_import(tmp_path)
        assert ids == db.execute("SELECT id FROM segments ORDER BY id").fetchall()
        for problem in ["text", "duplicate"]:
            assert "QQB quarantined" in run_import(
                tmp_path, change=problem, success=False
            )
            assert (
                db.execute("SELECT snapshot_id FROM active_snapshots").fetchone()
                == good
            )
        assert db.execute("SELECT count(*) FROM books WHERE code='QQB'").fetchone() == (
            1,
        )
        assert db.execute("SELECT count(*) FROM books WHERE code='QQC'").fetchone() == (
            3,
        )
        assert db.execute(
            "SELECT count(*) FROM book_checks WHERE error IS NOT NULL"
        ).fetchone() == (2,)
        assert db.execute(
            "SELECT count(*) FROM segments WHERE book='QQB'"
        ).fetchone() == (4,)
        assert db.execute("PRAGMA foreign_key_check").fetchall() == []


def test_private_lookup_and_proposals(tmp_path):
    import pytest

    from empyreum.references import apply_proposals, resolve
    from empyreum.search import lookup, verify_index

    proposal = dict(
        version=1,
        mappings=[
            dict(
                source="synthetic",
                passage="passage:split",
                evidence="local sample",
                segments=[["QQB", "2", "5a"], ["QQB", "2", "5b"]],
            )
        ],
    )
    run_import(tmp_path)
    with closing(connect(tmp_path / "catalogue.sqlite")) as db:
        with pytest.raises(ValueError, match="renewed review"):
            apply_proposals(db, proposal, {"synthetic"})
        proposal["mappings"][0]["snapshot"] = db.execute(
            "SELECT snapshot_id FROM active_snapshots"
        ).fetchone()[0]
    f = tmp_path / "spans.json"
    f.write_text(json.dumps(proposal), encoding="utf-8")
    run_import(tmp_path, extra=["--proposals", str(f)])
    with closing(connect(tmp_path / "catalogue.sqlite")) as db:
        key = db.execute("SELECT snapshot_id FROM active_snapshots").fetchone()[0]
        credit = json.loads(db.execute("SELECT manifest FROM snapshots").fetchone()[0])[
            "credit"
        ]
        assert credit == "Fixture author"
        assert (
            db.execute("""SELECT label FROM alignment_spans a JOIN segments s
          ON s.snapshot_id=a.snapshot_id AND s.id=a.segment_id ORDER BY a.ordinal""").fetchall()
            == [("5a",), ("5b",)]
        )
        proposal["mappings"][0]["snapshot"] = "snapshot:stale"
        with pytest.raises(ValueError, match="renewed review"):
            apply_proposals(db, proposal, {"synthetic"})
        apply_proposals(db, dict(version=1, mappings=[]), {"other"})
        assert db.execute("SELECT count(*) FROM alignment_spans").fetchone() == (2,)
        with pytest.raises(ValueError, match="missing source"):
            apply_proposals(db, proposal, {"other"})
        apply_proposals(db, dict(version=1, mappings=[]), {"synthetic"})
        assert db.execute("SELECT count(*) FROM alignment_spans").fetchone() == (0,)
        [origin] = lookup(db, "synthetic", address=["rOad.", "1", "1"])
        assert origin["text"] == "Before the bend."
        assert [(e["method"], e["reference"]) for e in origin["outgoing"]] == [
            ("tag", "QQB 2:4"),
            ("inherited", "QQB 2:6"),
        ]
        assert lookup(db, "synthetic", phrase="Shore") == []
        assert (
            lookup(db, "synthetic", phrase="before the bend")[0]["id"] == origin["id"]
        )
        assert lookup(db, "synthetic", phrase="alone")[0]["outgoing"] == []
        assert (
            lookup(db, "synthetic", address=["QQB", "2", "6"])[0]["incoming"][0][
                "reference"
            ]
            == "QQA 1:1"
        )
        assert db.execute(
            "SELECT count(*) FROM reading_order WHERE previous_id IS NOT NULL"
        ).fetchone() == (6,)
        with db:
            targets = [
                ["QQB.2.4", "Shore 2:4-6"],
                ["QQB.2.5", "Shore 2:5"],
                ["XYZ.1.1", "Absent 1:1"],
                ["QQB.2.6", "Shore 2:6-4"],
            ]
            db.execute("UPDATE notes SET targets=?", (json.dumps(targets),))
            resolve(db, key)
            assert db.execute(
                "SELECT state FROM note_links ORDER BY part"
            ).fetchall() == [("located",), ("ambiguous",), ("missing",), ("reversed",)]
            assert db.execute("SELECT count(*) FROM reference_members").fetchone() == (
                4,
            )
        db.execute("DELETE FROM segment_search WHERE segment_id=?", (origin["id"],))
        with pytest.raises(ValueError, match="differs"):
            verify_index(db, key)


def test_rebuild_under_new_id_without_daniel(tmp_path):
    from empyreum.search import lookup

    for source, include in [("first-id", True), ("unseen-id", False)]:
        store = tmp_path / source
        store.mkdir()
        run_import(store, source=source, include_daniel=include)
        with closing(connect(store / "catalogue.sqlite")) as db:
            assert bool(lookup(db, source, address=("DAN", "1", "1"))) == include
            [hit] = lookup(db, source, phrase="Before the bend")
            assert {e["reference"] for e in hit["outgoing"]} == {"QQB 2:4", "QQB 2:6"}
            [(manifest,)] = db.execute("SELECT manifest FROM snapshots")
            assert json.loads(manifest)["credit"] == "Fixture author"
            assert db.execute("SELECT count(*) FROM segments").fetchone() == (
                7 + include,
            )
