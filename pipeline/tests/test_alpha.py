import json

import pytest

from empyreum import alpha
from empyreum.bundle import Bundle


def test_public_projection_omits_notes_and_rejects_drift():
    example = json.loads((alpha.ROOT / "contracts/examples/study.json").read_bytes())
    [edition] = Bundle.model_validate(example["readings"]).editions
    v = edition.books[0].chapters[0].verses[0]
    v.kind, v.text = "publisher-note", "Private material"
    with pytest.raises(ValueError, match="segment IDs"):
        alpha.project(edition, b"", "Credit")
    ids = bytes(range(64))
    pin = alpha.project(edition, ids, "Credit")
    assert v.text == alpha.GAP and "Private material" not in edition.model_dump_json()
    assert v.id == "segment:" + ids[:16].hex()
    assert pin["addresses"] == 4 and pin["text"] == 3
    assert pin == alpha.project(edition, ids, "Credit")
    assert pin != alpha.project(edition, ids[::-1], "Credit")
    assert pin != alpha.project(edition, ids, "Another notice")
    edition.books[0].chapters[1].verses[0].text += " altered"
    assert pin != alpha.project(edition, ids, "Credit")
