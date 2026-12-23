import json
from contextlib import closing
from io import BytesIO
from zipfile import ZipFile

import pytest

from empyreum.database import connect
from empyreum.witnesses import Word, hebrew, key, swete
from empyreum.words import SCHEMA, connect_words, store_book, terms


def test_original_spelling_and_opt_in_modes():
    assert key("ΣΟΣ", "relaxed") == key("σός", "relaxed")
    assert key("Ἐν", "exact") == key("Ἐν", "exact") != key("ἐν", "exact")
    assert key("בְּרֵאשִׁ֖ית", "relaxed") == "בראשית"
    assert key("CÆLUM", "relaxed") == "caelum"
    assert key("Juvit", "relaxed") != "iuuit" and key("Juvit", "classical") == "iuuit"
    assert key("Vita", "exact") != "vita"
    assert not list(terms(Word("æ", "æ"), ["lemma"]))


def test_variants_repeated_labels_and_inflections():
    doc = """<osis xmlns="urn:test"><verse osisID="Gen.1.1">
    <w id="01abc" lemma="b/7225" morph="HR/Ncfsa">בְּ/רֵאשִׁ֖ית</w><seg>־</seg>
    <note><rdg type="x-qere"><w id="01xyz">א</w></rdg></note>
    </verse></osis>"""
    with ZipFile(BytesIO(), "w") as z:
        z.writestr("x/wlc/Gen.xml", doc)
        z.writestr("x/data/07.Test.txt", "7.1.1 ἀρχή.\n7.1.2 φῶς\n7.1.1 κύριος\n")
        ((_, [(_, _, parts)]),) = hebrew(z)
        word, punct, other = parts
        assert word.raw == "בְּ/רֵאשִׁ֖ית" and word.source == "01abc"
        assert set(terms(word, ["lemma"])) == {"lemma:b", "lemma:7225", "lemma:b/7225"}
        assert punct == "־" and other.variant == "x-qere"
        ((name, rows),) = swete(z)
        assert len(rows) == 3 and rows[0][2][0].raw == "ἀρχή."
        with closing(connect()) as db:
            db.executescript(SCHEMA)
            labels, count = store_book(
                db, "sample", "release", ["exact"], name, 0, rows
            )
            assert labels == ["1:1", "1:2", "1:1 [2]"] and count == 3


def test_ordered_alignment_and_invalidation():
    with closing(connect()) as db:
        db.executescript(SCHEMA)

        def load(source, stamp, db=db):
            repeated = Word(
                "λόγος",
                "λόγος",
                analyses=(("λόγος", "noun", ""), ("alternative", "other", "")),
            )
            store_book(
                db,
                source,
                stamp,
                ["lemma", "exact"],
                "Unknown",
                0,
                [
                    (
                        "2",
                        "5a",
                        [repeated, " ", repeated, " ", Word("cælum", "cælum"), "."],
                    )
                ],
            )
            return [
                row[0]
                for row in db.execute(
                    "SELECT id FROM occurrences WHERE witness=? ORDER BY ordinal",
                    (source,),
                )
            ]

        a = load("a", "first")
        b = load("b", "second")
        assert len(set(a + b)) == 6
        assert db.execute(
            "SELECT count(*) FROM terms WHERE lookup='lemma:alternative'"
        ).fetchone() == (4,)
        claim = dict(
            state="approved",
            basis="synthetic test",
            verb="compare",
            origin=a[:1],
            target=b[:2],
        )
        assert connect_words(db, dict(claim, state="disputed")) is None
        with pytest.raises(ValueError, match="ordered"):
            connect_words(db, dict(claim, target=b[::-1]))
        with pytest.raises(ValueError, match="Empty"):
            connect_words(db, dict(claim, target=[]))
        link = connect_words(db, claim)
        assert db.execute(
            "SELECT revision,side FROM members WHERE word=?", (b[1],)
        ).fetchone() == (link["revision"], 1)
        assert db.execute(
            "SELECT count(*) FROM members WHERE word=?", (a[1],)
        ).fetchone() == (0,)
        raw = json.loads(
            db.execute("SELECT contents FROM books WHERE witness='a'").fetchone()[0]
        )
        assert (
            "".join(t if isinstance(t, str) else t[1] for t in raw[0])
            == "λόγος λόγος cælum."
        )
        with closing(connect()) as fresh:
            fresh.executescript(SCHEMA)
            assert load("a", "changed", fresh) != a
            load("b", "second", fresh)
            with pytest.raises(ValueError, match="Stale"):
                connect_words(fresh, claim)


def test_small_test_manifest_is_source_scoped(tmp_path):
    from empyreum.words import bucket, export

    with closing(connect()) as db:
        db.executescript(SCHEMA)
        entries = []
        for witness in ("first", "other"):
            labels, _ = store_book(
                db,
                witness,
                witness,
                ["exact", "lemma"],
                "Sample",
                0,
                [("4", "2", [Word("φῶς", "φῶς", analyses=((witness, "noun", ""),))])],
            )
            entries.append(
                dict(
                    source=dict(id=witness, language="grc"),
                    books=[dict(name="Sample", labels=labels)],
                )
            )
        dest = tmp_path / "words"
        export(db, entries, [], dest)
        assert json.loads((dest / "index.json").read_bytes())["links"] == []
        term = "lemma:first"
        for witness in ("first", "other"):
            shard = json.loads((dest / witness / f"s{bucket(term)}.json").read_bytes())
            assert shard.get(term) == ([0] if witness == "first" else None)
