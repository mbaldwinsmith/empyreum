"""A printed number is insufficient to establish a safe return route."""

from empyreum.navigation import safe_runs


def test_compress_only_reversible_slots():
    slots = {("BK", 1, i): (2, i) for i in range(1, 9)}
    slots["BK", 2, 1] = (2, 2)
    groups = {("BK", 1, 4): (4, 5), ("BK", 1, 5): (4, 5)}
    caution = [["BK", 1, 7, 7, "unconfirmed boundary"]]
    assert safe_runs(slots, {"BK": 0}, groups, caution) == [
        [0, 1, 1, 1, 2, 1],
        [0, 1, 3, 3, 2, 3],
        [0, 1, 6, 6, 2, 6],
        [0, 1, 8, 8, 2, 8],
    ]
