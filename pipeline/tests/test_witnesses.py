"""Constraints for the 29 December witness register."""
import json
from pathlib import Path

import pytest

from empyreum.cosmos_release import supplement

PINS = Path(__file__).parents[2] / "sources" / "alpha"


def inputs(tmp_path):
    home = tmp_path / "alpha"
    home.mkdir()
    decision = json.loads((PINS / "decisions-29.json").read_bytes())
    for name in decision["accepted"]:
        (home / name).write_bytes((PINS / name).read_bytes())
    (home / "decisions-29.json").write_text(json.dumps(decision))
    return home, decision, json.loads((PINS / "cosmos.json").read_bytes())


def test_withdrawal_removes_reciprocal_links(tmp_path):
    home, decision, data = inputs(tmp_path)
    active = supplement(home, data)
    for row in active:
        decision["withdrawn"] = [row["revision"]]
        (home / "decisions-29.json").write_text(json.dumps(decision))
        remaining = supplement(home, data)
        assert len(remaining) == len(active) - 1
        assert row["id"] not in json.dumps(remaining)
        assert row["revision"] not in json.dumps(remaining)


@pytest.mark.parametrize("name", ["../languages.json", "witnesses-29.json", "history-release.json"])
def test_reopen_changed_evidence(tmp_path, name):
    home, _, data = inputs(tmp_path)
    with (home / name).open("ab") as out:
        out.write(b" ")
    with pytest.raises(ValueError, match="Review expired"):
        supplement(home, data)


def test_john_chapters_and_paragraphs(tmp_path):
    import gzip

    home, decision, data = inputs(tmp_path)
    packet = decision["packets"]["John-21-Chapters"]
    rows = [r for r in supplement(home, data) if r["code"] in packet["accepted"]]
    assert [r["code"] for r in rows] == packet["accepted"]
    assert len(rows) == 21
    with gzip.open(PINS / "history.json.gz") as stream:
        archive = {u["digest"]: u for u in json.load(stream)["units"]}
    for i, row in enumerate(rows):
        reading, = row["readings"]
        assert reading[1:3] == ["JHN", str(i + 1)]
        unit = archive[row["writing"]]
        assert row["source"] == unit["url"]
        assert 1 <= row["paragraph"] <= len(unit["paragraphs"])
        if i:
            assert rows[i - 1]["id"] in row["see"]
            assert row["id"] in rows[i - 1]["see"]
        assert "packetRevision" not in row


def test_contemplative_withdrawal_and_changed_evidence(tmp_path):
    from empyreum.cosmos_release import catalogue_digest, contemplative

    data = {"items": [], "snapshot": "test"}
    batch = {"version": 1, "base": catalogue_digest([]), "snapshot": "test",
             "items": [{"revision": "first", "reflection": "Sample", "see": [], "id": "a"}],
             "links": {}}
    blob = tmp_path / "contemplative.json"
    blob.write_text(json.dumps(batch))
    import hashlib
    record = {"version": 1, "withdrawn": ["first"], "evidence": {"first": "example"},
              "accepted": hashlib.sha256(blob.read_bytes()).hexdigest(),
              "published": catalogue_digest(batch["items"])}
    (tmp_path / "contemplative-release.json").write_text(json.dumps(record))
    with pytest.raises(ValueError, match="Withdrawn"):
        contemplative(tmp_path, data)
    blob.write_text("{}")
    with pytest.raises(ValueError, match="Unreviewed"):
        contemplative(tmp_path, data)
