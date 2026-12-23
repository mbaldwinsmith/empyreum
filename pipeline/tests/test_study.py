import json
from contextlib import closing

import pytest
from pydantic import ValidationError
from test_bundle import reading

from empyreum.database import connect
from empyreum.study import SCHEMA, Study, schema_text, study


def test_private_study(tmp_path):
    assert SCHEMA.read_text(encoding="utf-8") == schema_text()
    profiles, registry = reading(tmp_path)
    result = study(tmp_path, profiles, registry)
    assert Study.model_validate_json(result.model_dump_json()) == result
    tagged, inferred = result.references
    assert (tagged.method, inferred.method) == ("tag", "inherited")
    assert tagged.origin == inferred.origin and tagged.note == inferred.note
    assert tagged.targets != inferred.targets and tagged.difference is None
    with closing(connect(tmp_path / "catalogue.sqlite")) as db, db:
        db.execute("UPDATE notes SET usfx_origin='9. 4'")
    assert study(tmp_path, profiles, registry).references[0].difference.usfx == "9. 4"


def test_shared_study_contract():
    data = json.loads((SCHEMA.parent / "examples/study.json").read_bytes())
    assert Study.model_validate(data).model_dump() == data
    original = data["references"][0]
    for patch in [
        {"origin": "segment:missing"},
        {"edition": "edition:unknown"},
        {"targets": ["segment:missing"]},
        {"targets": []},
        {"targets": ["segment:b"] * 2},
        {"method": "printed"},
        {"reviewer": "private"},
    ]:
        data["references"][0] = original | patch
        with pytest.raises(ValidationError):
            Study.model_validate(data)
