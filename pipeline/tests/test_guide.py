import json
from collections import defaultdict

import pytest

from empyreum.alpha import PINS, ROOT
from empyreum.guide import Span, checked, intervals
from empyreum.profiles import load
from empyreum.trial import assess, passes


def test_signed_off_packet_is_bound_to_editions_and_public_revisions():
    raw = (PINS / "guide.json").read_bytes()
    pins = json.loads((PINS / "guide-release.json").read_bytes())
    readings = (PINS / "release.json").read_bytes()
    guide = checked(raw, pins, readings)
    assert [p.model_dump() for p in guide.profiles] == load()
    assert guide.divisions == json.loads((ROOT / "sources/divisions.json").read_bytes())
    assert (
        guide.step
        == json.loads((ROOT / "sources/numbering.json").read_bytes())["tvTms"]
    )
    assert len(pins["accepted"]) == 12
    for data, policy, editions in [
        (raw + b" ", pins, readings),
        (raw, pins, readings + b" "),
        (raw, pins | {"accepted": {}}, readings),
        (raw, pins | {"withdrawn": [guide.trails[0].cards[0].revision]}, readings),
    ]:
        with pytest.raises(ValueError):
            checked(data, policy, editions)


def test_intervals_hold_divided_verses_together_and_reject_gaps():
    a, b = ("left", "QQX", "2"), ("right", "QQX", "4")
    chapters = {a: ["1", "2a", "2b", "3"], b: ["9", "10"]}
    spec = Span(
        name="Text", book="QQX", spans={"left": "2:2a-2b", "right": "4:9"}, group=True
    )
    assert list(intervals(spec, chapters)) == [([*a, ["2a", "2b"]], [*b, ["9"]])]
    with pytest.raises(ValueError):
        list(intervals(spec.model_copy(update={"group": False}), chapters))
    with pytest.raises(ValueError):
        list(intervals(spec, chapters | {a: ["2a", None, "2b"]}))


def test_numbering_conflicts_and_unresolved_conditions_go_to_review():
    chapter = {"QQX.4": ["4", "5"]}
    assert passes("Qqx.4:5=Last", chapter, set())
    assert not passes("Qqx.4:4=Last", chapter, set())
    assert passes("Qqx.4:TextBeforeV1=NotExist", chapter, set()) is None
    assert passes("Qqx.4:4=Unknown", chapter, set()) is None
    config = dict(
        standard="b", standardBooks=["QQX"], types={"a": "Greek"}, books={"QQX": "Qqx"}
    )
    cells = [["a", "QQX", "4", ["5"]], ["b", "QQX", "4", ["4"]]]
    editions = {
        "a": dict(
            chapters=chapter, headings=set(), snapshot="s", ids={("QQX", "4", "5"): "i"}
        ),
        "b": {},
    }
    index = defaultdict(list)
    rule = dict(
        tests="Qqx.4:5=Last", standard="Qqx.4:5", tradition="Latin+Greek", line=999
    )
    index["Qqx.4:5"].append(rule)
    state, rows = assess(cells, index, editions, config)
    assert state == "review" and rows[0]["segment"] == "i" and rows[0]["line"] == 999
    rule["standard"] = "Qqx.4:4"
    assert assess(cells, index, editions, config)[0] == "agrees"
    rule["tests"] = "Qqx.4:4=Last"
    assert assess(cells, index, editions, config)[0] == "review"
