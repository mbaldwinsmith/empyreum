"""Pinned edition metadata. Each entry describes a pair of publisher exports."""

from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, TypeAdapter

Name = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]*$")]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
URL = Annotated[str, StringConstraints(pattern=r"^https://[^\s]+$")]


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, frozen=True)


class Archive(Record):
    filename: Name
    url: URL
    sha256: str = Field(pattern=r"^[a-f0-9]{64}$")


class Edition(Record):
    id: Name
    credit: Text
    scope: Text
    version: Text
    terms: URL
    uses: Text
    changes: list[Text] = Field(min_length=1)
    non_scripture: dict[Name, Literal["front", "auxiliary"]] = Field(
        default_factory=dict
    )
    forms: dict[Name, Text] = Field(default_factory=dict)
    usfm: Archive
    usfx: Archive


def load_registry(path: Path) -> dict[str, Edition]:
    entries = TypeAdapter(list[Edition]).validate_json(path.read_bytes())
    result = {item.id: item for item in entries}
    if not entries or len(entries) != len(result):
        raise ValueError("Expected a nonempty list of unique edition IDs")
    for entry in entries:
        if (
            entry.usfx.filename == entry.usfm.filename
            or entry.usfx.sha256 == entry.usfm.sha256
        ):
            raise ValueError("Expected distinct USFM and USFX archives")
    return result
