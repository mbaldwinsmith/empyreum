"""Closed interchange format for the first single-edition reader."""

import json
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

SCHEMA = Path(__file__).resolve().parents[2] / "contracts/catalogue.v1.json"
String = Annotated[str, Field(pattern=r"\S")]


class Public(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Source(Public):
    id: str = Field(pattern=r"^edition:[A-Za-z0-9][A-Za-z0-9._-]*$")
    snapshot: str = Field(pattern=r"^snapshot:[A-Za-z0-9][A-Za-z0-9._-]*$")
    credit: String


class Segment(Public):
    id: str = Field(pattern=r"^segment:[A-Za-z0-9][A-Za-z0-9._-]*$")
    book: String
    chapter: String
    label: String
    language: str = Field(pattern=r"^[a-z]{2,3}(-[A-Za-z0-9]+)*$")
    direction: Literal["rtl", "ltr"]
    text: String


class Catalogue(Public):
    version: Literal["1"]
    source: Source
    segments: list[Segment] = Field(min_length=1)

    @model_validator(mode="after")
    def distinct_ids(self):
        if len({s.id for s in self.segments}) != len(self.segments):
            raise ValueError("Duplicate segment ID")
        return self


def schema_text():
    schema = Catalogue.model_json_schema()
    schema["$schema"] = "https://json-schema.org/draft/2020-12/schema"
    return json.dumps(schema, indent=2, sort_keys=True) + "\n"


if __name__ == "__main__":
    SCHEMA.write_text(schema_text(), encoding="utf-8")
