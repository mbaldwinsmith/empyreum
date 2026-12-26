import gzip
import json

import pytest

from empyreum.history_release import ROOT, approved


def test_history_stops_before_release_on_changes_or_withdrawal(tmp_path):
    source = ROOT / "sources/alpha/history-release.json"
    record = json.loads(source.read_bytes())
    pin = tmp_path / source.name
    pin.write_text(json.dumps(dict(record, withdrawn=[record["accepted"]])))
    with pytest.raises(ValueError, match="No active"):
        approved(tmp_path, [])
    pin.write_bytes(source.read_bytes())
    (tmp_path / "history.json.gz").write_bytes(gzip.compress(b"{}"))
    with pytest.raises(ValueError, match="Unapproved"):
        approved(tmp_path, [])
