import pytest

from empyreum.apostolic import compare
from empyreum.observances import ranges


def fixture(parts, missing=0):
    native = {("ABC", "3", str(i)): str(i) for i in range(1, 9) if i != missing}
    return ranges(
        parts, "ABC", 3, native, "Example", {"edition": "test", "snapshot": "snapshot"}
    )


def test_skipped_verses_and_singletons():
    a, b = fixture([[1, 2], [5, 5]])
    assert a["hash"].endswith("/r/segment:1/segment:2")
    assert b["hash"].endswith("/v/segment:5")
    assert a["label"] == "Example 3:1–2"


def test_holes_inside_range_stop_the_packet():
    with pytest.raises(ValueError):
        fixture([[1, 4]], 2)
    for bad in [[], [[5, 2]], [[1, 3], [3, 4]], [[0, 1]]]:
        with pytest.raises(ValueError):
            fixture(bad)


def test_repeated_text_cannot_make_up_for_a_missing_section():
    phrase = "one two three four five six seven eight nine ten"
    assert compare([phrase], phrase) == [1, 1]
    assert min(compare([phrase, phrase], phrase)) < 0.5
