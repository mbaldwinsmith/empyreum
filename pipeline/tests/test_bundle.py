import json
from contextlib import closing

import pytest
from pydantic import ValidationError
from test_ingest import run_import

from empyreum.bundle import SCHEMA, Bundle, Profile, build, schema_text, verse
from empyreum.database import connect
from empyreum.portable import inline
from empyreum.registry import load_registry


def reading(tmp_path):
    run_import(tmp_path)
    profile = Profile(
        source="synthetic",
        title="A sample",
        language="en",
        direction="ltr",
        notice="Sample only",
        aliases={"QQB": ["Beach"]},
    )
    return [profile], load_registry(tmp_path / "source.json")


def test_export_order_aliases_and_omissions(tmp_path):
    assert SCHEMA.read_text(encoding="utf-8") == schema_text()
    profiles, registry = reading(tmp_path)
    result = build(tmp_path, profiles, registry)
    assert result == Bundle.model_validate_json(result.model_dump_json())
    [edition] = result.editions
    assert [b.name for b in edition.books] == ["Road", "Shore", "QQC"]
    assert "Beach" in edition.books[1].aliases
    assert [v.label for v in edition.books[1].chapters[0].verses] == [
        "4",
        "5a",
        "5b",
        "6",
    ]
    assert "See Shore" not in result.model_dump_json()
    with closing(connect(tmp_path / "catalogue.sqlite")) as db, db:
        db.execute("UPDATE segments SET body='' WHERE book='QQA' AND label='1'")
        db.commit()
        with pytest.raises(ValueError, match="Indexed text"):
            build(tmp_path, profiles, registry)
        key, sid = db.execute(
            "SELECT snapshot_id,id FROM segments WHERE book='QQA' AND label='1'"
        ).fetchone()
        note = verse(db, key, (sid, "1", "1", ""))
        assert note.kind == "publisher-note" and note.text.startswith("See Shore")
        db.execute("DELETE FROM segments WHERE book='QQC'")
        db.commit()
        with pytest.raises(ValueError, match="Incomplete text"):
            build(tmp_path, profiles, registry)


def test_export_fails_closed(tmp_path):
    profiles, registry = reading(tmp_path)
    result = build(tmp_path, profiles, registry).model_dump()
    row = result["editions"][0]
    with pytest.raises(ValidationError, match="Duplicate edition"):
        Bundle.model_validate(dict(result, editions=[row, row]))
    row["private_review"] = "hidden"
    with pytest.raises(ValidationError):
        Bundle.model_validate(result)
    registry["synthetic"] = registry["synthetic"].model_copy(update={"version": "new"})
    with pytest.raises(ValueError, match="Reimport"):
        build(tmp_path, profiles, registry)


def test_offline_copy_escapes_source_markup(tmp_path):
    result = build(tmp_path, *reading(tmp_path)).model_dump()
    result["editions"][0]["title"] = "</script><script>alert(1)</script>"
    html = '<script type="module" crossorigin src="/empyreum/assets/index-x.js"></script><link rel="stylesheet" crossorigin href="/empyreum/assets/index-y.css">'
    (tmp_path / "index-x.js").write_text("code", encoding="utf-8")
    (tmp_path / "index-y.css").write_text("sheet", encoding="utf-8")
    page = inline(html, tmp_path, json.dumps(result))
    assert page.count("</script>") == 2 and 'src="' not in page
    assert (
        json.loads(page.split('id="local-readings">')[1].split("</script>")[0])
        == result
    )
