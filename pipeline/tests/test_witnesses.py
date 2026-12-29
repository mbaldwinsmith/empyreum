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
