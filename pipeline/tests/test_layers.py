from types import SimpleNamespace as Record

import pytest

from empyreum.layers import concordance


def test_literals_require_every_term_in_one_running_verse():
    verses = [
        Record(id=str(i), text=text, kind="publisher-note" if i == 6 else "text")
        for i, text in enumerate(
            [
                "John",
                "Jesus",
                "john Jesus",
                "Johnathan Jesus",
                "John and Jesus",
                "Jesus, John",
                "Jesus and John",
            ]
        )
    ]
    for v in verses:
        v.label = v.id
    ch = Record(verses=verses, label="1")
    bundle = Record(editions=[Record(books=[Record(name="Text", chapters=[ch])])])
    queries = [["example", "persons", "Example", [["John", "Jesus"], ["Jesus, John"]]]]
    assert concordance(bundle, queries) == {
        "example": [[0, "4", "Text 1:4", 0], [0, "5", "Text 1:5", 0]]
    }
    with pytest.raises(ValueError):
        concordance(bundle, queries * 2)
    with pytest.raises(ValueError):
        concordance(bundle, [["empty", "persons", "Example", [[""]]]])
