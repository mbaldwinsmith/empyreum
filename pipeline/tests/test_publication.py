from contextlib import closing

import pytest
from test_bundle import reading
from test_review import PROPOSE, REASON, command

from empyreum.bundle import build
from empyreum.database import connect
from empyreum.publication import addresses, fingerprint, prepare, release


def test_two_separate_gates(tmp_path):
    bundle = build(tmp_path, *reading(tmp_path))
    endpoints = set(addresses(bundle).values())
    policy = {"version": 1, "cleared": {}, "withdrawn": []}
    command(tmp_path, *PROPOSE)

    def proposal():
        with closing(connect(tmp_path / "catalogue.sqlite")) as db:
            return prepare(
                db,
                bundle,
                1,
                credit="Fixture",
                citation="https://example.org/test",
                terms="Test",
            )

    with pytest.raises(ValueError):
        proposal()
    command(tmp_path, "approve", "1", *REASON)
    row = proposal()
    assert all(s not in str(row) for s in ["private test", "test decision", "fixture"])
    with pytest.raises(ValueError):
        release([row], policy, endpoints)
    policy["cleared"][row["revision"]] = fingerprint(row)
    assert release([row], policy, endpoints) == [row]
    for change in [
        dict(wording="changed"),
        dict(reason="secret"),
        dict(terms="changed"),
    ]:
        with pytest.raises(ValueError):
            release([row | change], policy, endpoints)
    with pytest.raises(ValueError):
        release([row], policy, endpoints - {row["target"]})
    command(tmp_path, "withdraw", "1", *REASON)
    with pytest.raises(ValueError):
        proposal()
    policy["withdrawn"].append(row["revision"])
    with pytest.raises(ValueError):
        release([row], policy, endpoints)
