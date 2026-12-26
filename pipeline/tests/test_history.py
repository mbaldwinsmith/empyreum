from collections import Counter

import pytest

from empyreum.history import Writing, heading, match, reason, shingles, validate_period


def test_transcription_omits_notes_and_requires_closure():
    parser = Writing()
    ps = parser.extract(
        '<article><h1>Title</h1>First<sup>1</sup> &amp; second.<br/>Third.<section class="notes">Comment</section></article>'
    )
    assert ps == ["First & second.", "Third."]
    assert parser.closed
    incomplete = Writing()
    incomplete.extract("<article>Truncated")
    assert reason(1, ps, incomplete.closed, ("test", 1, 1, True, True))
    assert reason(None, ps, True, None)


def test_no_inherited_chapter_range_expansion_or_fallback():
    s = {"book": "XYZ", "prefix": "Test|Chapter"}
    native = {("XYZ", "4", "2"): "abc", ("XYZ", "4", "3"): ""}
    assert heading(s, "Chapter IV. 2-6.", native) == {
        "printed": "Chapter IV. 2",
        "sid": "segment:abc",
        "label": "XYZ 4:2",
    }
    for x in [
        "Chapter IIII. 2",
        "Verse 2",
        "Test 4:3",
        "Test 4:5",
        "See Test 4:2",
        "Other 4:2",
    ]:
        assert heading(s, x, native) is None


def test_excerpt_and_repetition_are_not_a_complete_witness():
    words = ["token" + chr(i // 26 + 97) + chr(i % 26 + 97) for i in range(500)]
    grams = shingles(" ".join(words))

    def check(w):
        return reason(
            1, w, True, match(w, dict.fromkeys(grams, "a"), {"a": Counter(grams)})
        )

    assert not check(words)
    assert check(words[:250])
    assert check(words[:250] * 2)
    assert check(words + ["intrusion"] * 120)


def test_dates_are_typed_and_alternatives_keep_sources():
    period = dict(name="Example", kind="reception", dates=[])
    validate_period(period)
    d = dict(start=388, end=399, approx=True, credit="A", url="https://example.org")
    for kind in ["event", "reception", "manuscript", "edition"]:
        validate_period(
            dict(period, kind=kind, dates=[d, dict(d, credit="B", start=390)])
        )
    for change in [
        dict(start=400),
        dict(url=""),
        dict(credit=""),
        dict(approx="false"),
        dict(start=0),
    ]:
        with pytest.raises(ValueError):
            validate_period(dict(period, dates=[dict(d, **change)]))


def test_heading_conflict_is_retained_without_silently_moving_a_verse():
    from empyreum.history import disagreement

    s = {"book": "ABC", "prefix": "Abc|Example"}
    ref = {"printed": "Abc i. 9", "label": "ABC 1:9"}
    assert disagreement(s, ref, ["Abc", "1", "9"]) is None
    assert "1:8" in disagreement(s, ref, ["Abc", "1", "8"])
    assert disagreement(s, ref, ["Other", "1", "9"])
