import hashlib
import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from empyreum.registry import load_registry

ROOT = Path(__file__).resolve().parents[2]
REGISTER = ROOT / "sources/editions.json"


def test_paired_pins():
    editions = load_registry(REGISTER)
    assert set(editions) >= {"engDRA", "eng-webbe", "eng-Brenton"}
    for edition in editions.values():
        for archive in (edition.usfm, edition.usfx):
            data = (ROOT / "dev/import-kit" / archive.filename).read_bytes()
            assert hashlib.sha256(data).hexdigest() == archive.sha256


def test_add_edition_by_record(tmp_path):
    data = json.loads(REGISTER.read_text(encoding="utf-8"))
    file = tmp_path / "editions.json"
    copy = dict(data[0], id="other")
    file.write_text(json.dumps([*data, copy]), encoding="utf-8")
    assert load_registry(file)["other"].usfx.filename == copy["usfx"]["filename"]
    for bad in [
        data[0],
        dict(copy, credit=""),
        dict(copy, usfx=dict(copy["usfx"], filename="../book.zip")),
    ]:
        file.write_text(json.dumps([*data, bad]))
        with pytest.raises((ValueError, ValidationError)):
            load_registry(file)
