import json

import pytest
from pydantic import ValidationError
from test_readings import cases

from empyreum.catalogue import SCHEMA, Catalogue, schema_text


def example(name="valid"):
    return json.loads(
        (SCHEMA.parent / f"examples/{name}.json").read_text(encoding="utf-8")
    )


def test_schema_and_roundtrip():
    assert SCHEMA.read_text(encoding="utf-8") == schema_text()
    obj = Catalogue.model_validate(example())
    assert json.loads(obj.model_dump_json()) == example()
    assert [s.label for s in obj.segments] == cases["split"]["labels"]
    assert {s.book for s in obj.segments} == {cases["split"]["book"]}
    before = obj.segments[0].id
    obj.segments[0].label = "8α"
    assert Catalogue.model_validate_json(obj.model_dump_json()).segments[0].id == before


def test_reject_private_or_broken():
    valid = example()
    missing = example()
    del missing["source"]["id"]
    for value in (
        example("invalid"),
        missing,
        dict(valid, version="2"),
        dict(valid, version=True),
        dict(valid, segments=valid["segments"] * 2),
        dict(valid, review="draft"),
    ):
        with pytest.raises(ValidationError):
            Catalogue.model_validate(value)
