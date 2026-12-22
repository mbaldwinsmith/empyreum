import json
import subprocess
import sys
from contextlib import closing
from pathlib import Path
from zipfile import ZipFile

import pytest

from empyreum.database import connect
from empyreum.inventory import inventory
from empyreum.registry import load_registry

ROOT = Path(__file__).resolve().parents[2]
KIT = ROOT / "dev/import-kit"
REGISTER = ROOT / "sources/editions.json"


def test_all_editions(tmp_path):
    subprocess.run(
        [
            sys.executable,
            "-m",
            "empyreum",
            "--store",
            str(tmp_path),
            "--local",
            str(KIT),
        ],
        cwd=ROOT / "pipeline",
        check=True,
    )
    baseline = json.loads((KIT / "results.json").read_text(encoding="utf-8"))
    with closing(connect(tmp_path / "catalogue.sqlite")) as db:
        reports = {
            k: json.loads(r)
            for k, r in db.execute(
                "SELECT source_id, report FROM snapshots JOIN inventories ON snapshots.id=inventories.snapshot_id"
            )
        }
    assert reports.keys() == load_registry(REGISTER).keys()
    for key, report in reports.items():
        assert not report["problems"]
        for fmt in ["usfm", "usfx"]:
            assert report[fmt]["expected"]
            if key not in baseline:
                continue
            assert report[fmt]["expected"] == {
                book: n for book, n in baseline[key]["book_rows"].items() if n
            }
    books = {
        b["code"]: b for f in reports["eng-webbe"]["usfm"]["files"] for b in f["books"]
    }
    assert books["DAN"]["form"] != books["DAG"]["form"]
    assert books["FRT"]["kind"] == "front" and books["GLO"]["kind"] == "auxiliary"


def test_unknown_duplicate_and_mismatched_members(tmp_path):
    edition = next(iter(load_registry(REGISTER).values()))
    a, b = tmp_path / "a.zip", tmp_path / "b.zip"
    with ZipFile(a, "w") as z:
        z.writestr("unrecognised.bin", "")
        for name in ["first", "second"]:
            z.writestr(name + ".usfm", r"\id ABC" + "\n" + r"\v 1 a")
        z.writestr("not-the-code.usfm", r"\id QUA" + "\n" + r"\v 1 example")
        z.writestr("no-id.usfm", r"\v 3 text")
    with ZipFile(b, "w") as z:
        z.writestr("new_usfx.xml", '<usfx><book id="QUA"><v/><v/></book></usfx>')
    report = inventory(edition, a, b)
    assert [f["kind"] for f in report["usfm"]["files"]] == [
        "unknown",
        "duplicate",
        "duplicate",
        "scripture",
        "unknown",
    ]
    assert report["usfm"]["expected"] == {"QUA": 1}
    assert "QUA count mismatch 1 vs 2" in report["problems"]
    with ZipFile(b, "w") as z:
        z.writestr("new_usfx.xml", "<!DOCTYPE usfx><usfx/>")
    with pytest.raises(ValueError, match="DTD"):
        inventory(edition, a, b)


def test_new_edition_alone_through_cli(tmp_path):
    """No English register, publisher naming convention or known passage required."""
    import hashlib

    record = json.loads(REGISTER.read_bytes())[0]
    record.update(id="new", forms={}, non_scripture={}, credit="Synthetic")
    for fmt, name, content in [
        ("usfm", "fragment.usfm", "\\id ZZQ\n\\c 4\n\\v 8a One\n\\v 8b Two"),
        (
            "usfx",
            "demo_usfx.xml",
            '<usfx><book id="ZZQ"><c id="4"/><v id="8a"/>One<ve/><v id="8b"/>Two<ve/></book></usfx>',
        ),
    ]:
        archive = tmp_path / (fmt + ".zip")
        with ZipFile(archive, "w") as z:
            z.writestr(name, content)
        record[fmt] = dict(
            filename=archive.name,
            url="https://example.org/" + archive.name,
            sha256=hashlib.sha256(archive.read_bytes()).hexdigest(),
        )
    register = tmp_path / "registry.json"
    register.write_text(json.dumps([record]), encoding="utf-8")
    cmd = [
        sys.executable,
        "-m",
        "empyreum",
        "--local",
        str(tmp_path),
        "--register",
        str(register),
        "--store",
        str(tmp_path),
    ]
    for _ in range(2):
        subprocess.run(cmd, check=True, cwd=ROOT / "pipeline")
    with closing(connect(tmp_path / "catalogue.sqlite")) as db:
        [(body,)] = db.execute("select report from inventories")
        assert json.loads(body)["usfm"]["expected"] == {"ZZQ": 2}
        assert db.execute("select count(*) from acquisitions").fetchone() == (2,)
