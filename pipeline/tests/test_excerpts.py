import pytest

from empyreum.excerpts import approved, digest, embedded, fingerprint, project, targets


def sample():
    line = "🌿 The words of a witness."
    row = dict(
        key="c",
        revision="r",
        text="The words",
        credit="edition",
        speaker="author",
        basis="test fixture",
        locator="p. 1",
        source="https://example.org",
        rendering="Historical English",
        state="candidate",
        proof=dict(
            work="u", paragraph=1, sha256=digest(line.encode()), start=2, end=11
        ),
    )
    return row, {"c": ("r", "u", 1)}, {"u": [line]}


def test_context_and_claim():
    row, claims, works = sample()
    assert project([row], claims, works)["c"]["text"] == "The words"
    with pytest.raises(ValueError):
        project([row, row], claims, works)
    for changes in (
        {"revision": "other"},
        {"credit": ""},
        {"text": "The Words"},
        {"source": "javascript:test"},
    ):
        with pytest.raises(ValueError):
            project([{**row, **changes}], claims, works)
    works["u"][0] += " Changed."
    with pytest.raises(ValueError):
        project([row], claims, works)


def test_decisions():
    row, _, _ = sample()
    batch = dict(version=1, rows=[row])
    register = dict(version=1, cleared={}, withdrawn=[])
    with pytest.raises(ValueError):
        approved(batch, register)
    row["state"] = "released"
    register["cleared"][fingerprint(row)] = dict(
        editorial="e", rights="r", publication="p"
    )
    assert approved(batch, register) == [row]
    register["withdrawn"].append("c")
    with pytest.raises(ValueError):
        approved(batch, register)
    register["withdrawn"].clear()
    row["text"] = "other"
    with pytest.raises(ValueError):
        approved(batch, register)


def test_translation_and_injection():
    row, _, _ = sample()
    row.update(rendering="Machine translation from Greek", proof={"sha256": "a" * 64})
    claims = {"c": ("r", None, None)}
    with pytest.raises(ValueError):
        project([row], claims, {})
    row.update(original="</script>", translationVersion="1")
    with pytest.raises(ValueError):
        project([row], claims, {})
    row["proof"]["sha256"] = digest(row["original"].encode())
    assert embedded(project([row], claims, {})).count("</script>") == 1
    assert not embedded({})


def test_other_targets_change_revision():
    base = ["u", 1, "Book 1", ["a"], "Explanation"]
    assert targets([], [base]) != targets([], [[*base, [["Book 2", ["b"]]]]])
    assert not targets([dict(rendering="Historical English")], [])


def test_catena_release_scope():
    import json
    from pathlib import Path

    pins = Path(__file__).resolve().parents[2] / "sources" / "alpha"
    rows = approved(
        json.loads((pins / "excerpts.json").read_bytes()),
        json.loads((pins / "excerpt-release.json").read_bytes()),
    )
    assert len({r["key"] for r in rows}) == len(rows) == 1128
    assert sum(r["key"].startswith("connection/") for r in rows) == 313
    assert sum("original" in r for r in rows) == 17
    assert not any(
        "Clarke, 1918" in r["credit"] or "Hallock" in r["credit"] and "1932" in r["credit"]
        for r in rows
    )
