from xml.etree.ElementTree import fromstring

import pytest

from empyreum.readings import from_xml, reconcile, usj

PAIR = r"""\id ZZQ
\h Sample
\c 1
\d Heading\f + \fr 1:0 \ft Heading note.\f*
\p
\v 8a First\f + \fr 1:8a \ft A note.\f*
\q1 line
\q2 continues.
\v 8b \f + \fr 1:8b \ft Omitted.\f*
"""
XML = """<book id="ZZQ"><h>Sample</h><c id="1"/>
<d>Heading<f><fr>1:0</fr><ft>Heading note.</ft></f></d>
<p><v id="8a"/>First<f><fr>1:8a</fr><ft>A note.</ft></f></p>
<q>line</q><q>continues.<ve/>
<v id="8b"/><f><fr>1:8b</fr><ft>Omitted.</ft></f><ve/></q></book>"""


def test_text_and_note_boundaries():
    book = reconcile(usj(PAIR), from_xml(fromstring(XML)), 2)
    assert [(v.label, v.body) for v in book.verses] == [
        ("8a", "First line continues."),
        ("8b", ""),
    ]
    assert [(n.index, n.offset) for n in book.notes] == [(None, 0), (0, 5), (1, 0)]
    assert book.notes[1].text == "A note."


@pytest.mark.parametrize(
    "wrong",
    [
        XML.replace("First", "Changed"),
        XML.replace("A note.", "Wrong note."),
        XML.replace("First<f>", "<f>").replace(
            "note.</ft></f></p>", "note.</ft></f>First</p>"
        ),
        XML.replace("8a", "9a"),
    ],
)
def test_disagreement(wrong):
    with pytest.raises(ValueError, match="mismatch"):
        reconcile(usj(PAIR), from_xml(fromstring(wrong)), 2)


def test_unknown_marker():
    with pytest.raises(ValueError):
        usj(PAIR + "\\zzextra uncertain\n")
    with pytest.raises(ValueError, match="Unrecognised"):
        from_xml(fromstring(XML.replace("First", "<madeup>First</madeup>")))


def test_numbered_title_speaker_break_and_historical_note():
    text = r"""\id ZZQ
\c 1
\d
\v 1 A song
\p
\v 2 First.\f + \fr 1:2 \xt Rom. 1. 1.\f*
\sp Friends
\q1 Second.
\d BETH
\q1
\v 3 Third.
"""
    xml = """<book id="ZZQ"><c id="1"/><d><v id="1"/>A song<ve/></d>
    <p><v id="2"/>First.<f><fr>1. 2</fr><xt>Rom. 1. 1.</xt></f></p>
    <p style="sp">Friends</p><q>Second.</q><d>BETH<ve/></d>
    <q><v id="3"/>Third.<ve/></q></book>"""
    book = reconcile(usj(text), from_xml(fromstring(xml)), 3)
    assert [v.body for v in book.verses] == ["A song", "First. Second.", "Third."]
    assert book.notes[0].citations == ["Rom. 1. 1."]


def test_nested_word_in_poetry():
    book = usj(r"""\id ZZQ
\c 1
\q1
\v 1 A line. \qs \+w Pause|strong="H123"\+w*.\qs*
""")
    assert book.verses[0].body == "A line. Pause."
    assert book.diagnostics


def test_unexplained_omission_even_when_exports_agree():
    left, right = usj(PAIR), from_xml(fromstring(XML))
    left.notes.pop()
    right.notes.pop()
    with pytest.raises(ValueError, match="Unexplained empty verse"):
        reconcile(left, right, 2)
