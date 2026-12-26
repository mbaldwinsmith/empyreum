import json
from contextlib import closing

import pytest
from test_ingest import run_import

from empyreum.database import connect
from empyreum.discovery import ROOT, SCHEMA
from empyreum.review_reader import Commentary, Place, build

SOURCE = dict(title="Test & check", locator="§1", url="https://example.org/work")
DIRECT = dict(
    kind="commentary",
    address="synthetic/QQA/1/1",
    source=SOURCE,
    route="direct",
    credited="Test <script>",
    translator="Translator",
    editor="Editor",
    rights="citation-only",
    qualification="Check.",
)
SITE = dict(name="Harbour", basis="Later shrine", source=SOURCE)
PLACE = dict(
    kind="place",
    address="synthetic/QQA/1/2",
    entity="town",
    occurrence="Qqa.1.2",
    sites=[SITE, dict(SITE, name="Hill")],
)


def test_import_chain_and_disputed_place(tmp_path):
    run_import(tmp_path)
    with closing(connect(tmp_path / "discovery.sqlite")) as db, db:
        db.executescript(SCHEMA)
        pin = json.loads((ROOT / "sources/discovery.json").read_bytes())["TIPNR.txt"]
        db.execute("INSERT INTO provenance VALUES('TIPNR.txt',?)", (json.dumps(pin),))
        db.execute("INSERT INTO entity VALUES('town','Town','H1','PLACE','',1,0)")
        db.execute(
            "INSERT INTO form VALUES(2,'town','Named','Town','Town','H1','Town')"
        )
        db.execute("INSERT INTO occurrence VALUES(2,1,'Qqa.1.2','Qqa.1.2')")
    p = tmp_path / "study.json"
    p.write_text(
        json.dumps(
            dict(
                version=1,
                checked="today",
                entries=[
                    DIRECT,
                    dict(DIRECT, route="anthology", compiler="Compiler"),
                    PLACE,
                ],
            )
        )
    )
    output = build(tmp_path, p)
    assert build(tmp_path, p) == output
    html = output.read_text()
    assert "<script>" not in html and "Test &lt;script&gt;" in html
    assert "Disputed location" in html and "Hill" in html and "Harbour" in html
    with closing(connect(tmp_path / "catalogue.sqlite")) as db:
        fathers = [
            j
            for (s,) in db.execute("SELECT witness FROM witnesses")
            if (j := json.loads(s))["kind"] == "Fathers"
        ]
        assert sorted(j["intermediary"] for j in fathers) == [
            "",
            "Compiled by Compiler",
        ]
        assert all("Translator" in j["edition"] for j in fathers)
    p.write_text(p.read_text().replace("Qqa.1.2", "Qqa.1.9"))
    with pytest.raises(ValueError, match="place identity"):
        build(tmp_path, p)


def test_reject_incomplete_or_unsafe_sources():
    for extra in [
        dict(compiler="later collector"),
        dict(route="anthology"),
        dict(translator=" "),
        dict(quote="unlicensed"),
        dict(source=dict(SOURCE, url="javascript:alert(1)")),
    ]:
        with pytest.raises(ValueError):
            Commentary.model_validate({**DIRECT, **extra})
    with pytest.raises(ValueError):
        Place.model_validate(dict(PLACE, sites=[SITE, SITE]))
