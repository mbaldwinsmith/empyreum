from empyreum.navigation import (
    compress,
    project_span,
    step_routes,
    supported,
)


def test_conditioned_renumbering_and_ambiguity():
    p = {"tradition": "Latin", "numberedTitles": ["AAA"]}
    native = {("AAA", 2): {1: set(), 2: set(), 3: set()}}

    def compile(*specs):
        rules = "\n".join(
            f"Latin+Greek\tAaa.2:{v}\tAaa.3:1\tRenumber verse\t\t\t\t\t{check}"
            for v, check in specs
        )
        return step_routes(
            "#DataStart(Expanded)\n" + rules + "\n#DataEnd(Expanded)", p, native
        )

    test = "AAA.2:3=Last & Aaa.2:TextBeforeV1=NotExist & Aaa.2:2=Exist"
    assert compile((2, test)) == {("AAA", 3, 1): (2, 2)}
    assert not compile((2, test), (3, test))
    for fail in [
        "Aaa.2:4=Exist",
        "Aaa.2:2=Last",
        "Aaa.2:1>Aaa.2:2",
        "Unknown",
        "Aaa.1:1=Exist",
    ]:
        assert not compile((2, fail))


def test_text_comparison_can_only_veto():
    words = {"offer", "flour"}
    chapters = {1: {"offer", "flour"}, 2: {"flour"}}
    assert supported(words, chapters, 1)
    assert not supported(words, chapters, 2)
    chapters[2].add("offer")
    assert not supported(words, chapters, 1)


def test_merged_chapter_and_range_interior_checks():
    native = {("AAA", 5): {1: set(), 2: set(), 3: set(), 4: set()}}
    mapping = {
        ("AAA", 1, 1): (5, 1),
        ("AAA", 1, 2): (5, 2),
        ("AAA", 2, 1): (5, 3),
        ("AAA", 2, 2): (5, 4),
    }
    limits = {("AAA", 1): 2, ("AAA", 2): 2}

    def span(i=1, whole=None):
        return project_span("AAA", 1, i, 2, 2, limits, mapping, native, whole or {})

    assert span()
    assert compress(mapping, {"AAA": 0}) == [[0, 1, 1, 2, 5, 1], [0, 2, 1, 2, 5, 3]]
    assert not span(2, {("AAA", 1, 2): (1, 2)})
    mapping["AAA", 1, 2] = (5, 3)
    assert not span()
    del mapping["AAA", 1, 2]
    assert not span()
