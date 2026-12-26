import pytest

from empyreum.profiles import compare, load


def test_independent_order_variants_and_source_gaps():
    catholic, orthodox = load()
    assert [len(p["books"]) for p in (catholic, orthodox)] == [73, 78]
    assert dict(orthodox["books"])["EZR"] == "2 Esdras"
    books = {k: dict(name=k, aliases=[]) for k in ["2ES", "EST", "ESG", "EZR"]}
    rules = {"EST": [["ESG"], "Greek"], "NEH": [["EZR"], "Combined"]}
    rows = compare(orthodox, books, rules)
    members = {r["code"]: r for r in rows if r["included"]}
    assert members["4MA"]["disputed"] and not members["4MA"]["sources"]
    assert members["NEH"]["sources"] == members["EZR"]["sources"] == ["EZR"]
    assert members["EST"]["sources"] == ["ESG"]
    assert {r["code"] for r in rows if not r["included"]} == {"2ES", "EST"}
    with pytest.raises(ValueError):
        compare(catholic, {}, rules)
