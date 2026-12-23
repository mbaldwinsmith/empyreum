"""Two independent projections of the publisher data, reconciled before storage."""

import re
from dataclasses import dataclass, field
from xml.etree import ElementTree as ET

from usfm_grammar import USFMParser
from usfm_grammar.errors import ParameterError, ParsingError, USFMGrammarError


def tidy(s: str) -> str:
    return " ".join(s.split())


@dataclass
class Verse:
    chapter: str
    label: str
    body: str = ""


@dataclass
class Note:
    kind: str
    chapter: str
    index: int | None
    offset: int
    text: str
    targets: list[tuple[str, str]] = field(default_factory=list)
    citations: list[str] = field(default_factory=list)
    origin: str = ""
    usfm_origin: str = ""


@dataclass
class Book:
    code: str
    verses: list[Verse] = field(default_factory=list)
    notes: list[Note] = field(default_factory=list)
    diagnostics: list[str] = field(default_factory=list)
    aliases: list[str] = field(default_factory=list)


def usj(text: str):
    # Only normalise the parser copy. Retain the original, including word
    # attributes, at the pinned archive member. Never ignore a parser error.
    text, ends = re.subn(r"(\\xt [^\\]*)(?=\\f(?:t |qa |\*))", r"\1\\xt*", text)
    text, words = re.subn(r"(\\qs )\\\+w ([^|\\]+)\|[^\\]+\\\+w\*", r"\1\2", text)
    diagnostics = []
    if ends:
        diagnostics.append(f"Explicit footnote target closures: {ends}")
    if words:
        diagnostics.append(f"Nested poetry word wrappers projected as text: {words}")
    try:
        p = USFMParser(usfm_string=text)
        if p.errors:
            raise ValueError(f"USFM diagnostics ({len(p.errors)}): {p.errors[:4]}")
        doc = p.to_usj()
    except (ParameterError, ParsingError, USFMGrammarError) as exc:
        raise ValueError(f"USFM conversion failed: {exc}") from exc
    book = from_usj(doc)
    book.diagnostics.extend(diagnostics)
    return book


HEADINGS = set("ide h toc1 toc2 toc3 mt1 mt2 mt3 d sp ms1 s1 cl cp is1 ip".split())
LAYOUT = set("p m mi nb b pc pi1 li1 q1 q2 q3".split())
INLINE = set("sc it add w wj qs bk wh".split())


def strings(node):
    if isinstance(node, str):
        return node
    return "".join(strings(child) for child in node.get("content", []))


def from_usj(doc):
    book = Book("")
    chapter = ""
    current = None

    def walk(node):
        nonlocal chapter, current
        if isinstance(node, str):
            if current is not None:
                current.body += node
            return
        marker = node.get("marker")
        if marker == "id":
            book.code = node["code"]
            return
        if marker == "c":
            chapter = node["number"]
            current = None
            return
        if marker == "v":
            current = Verse(chapter, node["number"])
            book.verses.append(current)
            return
        if marker == "sp":
            # A speech label may interrupt a verse without ending it.
            return
        if marker in ("f", "x"):
            parts = node.get("content", [])

            def is_origin(part):
                return isinstance(part, dict) and part.get("marker") in ("fr", "xo")

            origin = tidy("".join(c["content"][0] for c in parts if is_origin(c)))
            text = tidy(
                "".join(
                    strings(c)[len(c["content"][0]) :] if is_origin(c) else strings(c)
                    for c in parts
                )
            )
            book.notes.append(
                Note(
                    marker,
                    chapter,
                    len(book.verses) - 1 if current else None,
                    len(tidy(current.body)) if current else 0,
                    text,
                    origin=origin,
                )
            )
            return
        if marker in HEADINGS:
            current = None
            if marker in ("h", "toc1", "toc2", "toc3"):
                book.aliases.append(tidy(strings(node)))
        elif marker in LAYOUT:
            if current:
                current.body += " "
        elif marker not in INLINE and node["type"] != "USJ":
            raise ValueError(f"Unrecognised USJ marker {marker!r}")
        for child in node.get("content", []):
            walk(child)

    walk(doc)
    for verse in book.verses:
        verse.body = tidy(verse.body)
    return book


def xml_books(stream):
    """Release completed XML subtrees. The inventory pass already rejects DTDs."""
    for _, node in ET.iterparse(stream, events=("end",)):
        if node.tag == "book":
            yield node
            node.clear()


def from_xml(root):
    book = Book(root.attrib["id"])
    current = None
    chapter = ""

    def emit(text):
        if current and text:
            current.body += text

    def walk(node):
        nonlocal chapter, current
        t = node.tag
        if t == "c":
            chapter = node.attrib["id"]
        elif t == "v":
            if current or not chapter:
                raise ValueError("Invalid verse boundary")
            current = Verse(chapter, node.attrib["id"])
            book.verses.append(current)
        elif t == "ve":
            if not current:
                raise ValueError("Unexpected end of verse")
            current.body = tidy(current.body)
            current = None
        elif t in ("f", "x"):
            origin = tidy(
                "".join("".join(c.itertext()) for c in node if c.tag in ("fr", "xo"))
            )
            text = tidy(
                (node.text or "")
                + "".join(
                    ("" if c.tag in ("fr", "xo") else "".join(c.itertext()))
                    + (c.tail or "")
                    for c in node
                )
            )
            book.notes.append(
                Note(
                    t,
                    chapter,
                    len(book.verses) - 1 if current else None,
                    len(tidy(current.body)) if current else 0,
                    text,
                    [
                        (r.get("tgt", ""), tidy("".join(r.itertext())))
                        for r in node.iter("ref")
                    ],
                    [tidy("".join(r.itertext())) for r in node.iter("xt")],
                    origin=origin,
                )
            )
            return
        elif (
            t
            not in {
                "book",
                "id",
                "ide",
                "toc",
                "h",
                "p",
                "q",
                "b",
                "cl",
                "cp",
                "d",
                "s",
                "vp",
                "ref",
            }
            | INLINE
        ):
            raise ValueError(f"Unrecognised USFX element {t!r}")
        # A descriptive heading can contain the end milestone of the
        # preceding verse. Preserve numbered Psalm titles as genuine verses.
        if (
            t == "s"
            or (t == "d" and node.find(".//v") is None)
            or node.get("style") in ("sp", "ms", "ms1", "s1")
        ):
            for child in node.iter():
                if child.tag == "ve":
                    walk(child)
                if child.tag in ("f", "x"):
                    save = current
                    current = None
                    walk(child)
                    current = save
            return
        if t in ("q", "p"):
            emit(" ")
        emit(node.text)
        for child in node:
            walk(child)
            emit(child.tail)

    walk(root)
    if current:
        raise ValueError("Unclosed verse")
    return book


def differing_origins(usfm: str, usfx: str):
    return re.sub(r"[.]\s*", ":", usfx).rstrip(":") != usfm


def reconcile(left: Book, right: Book, expected: int):
    if left.code != right.code or not left.code:
        raise ValueError("Book code mismatch")
    if len(left.verses) != expected or len(right.verses) != expected:
        raise ValueError(f"Verse count differs from inventory ({expected})")
    for a, b in zip(left.verses, right.verses, strict=True):
        if a != b:
            raise ValueError(f"Label or text mismatch at {a.chapter}:{a.label}")
    if len(left.notes) != len(right.notes):
        raise ValueError("Note count mismatch")
    for n, (a, b) in enumerate(zip(left.notes, right.notes, strict=True)):
        if (a.kind, a.chapter, a.index, a.offset) != (
            b.kind,
            b.chapter,
            b.index,
            b.offset,
        ):
            raise ValueError(f"Note anchor mismatch at note {n + 1}")
        b.usfm_origin = a.origin
        if differing_origins(a.origin, b.origin):
            right.diagnostics.append(
                f"Note {n + 1} origin labels differ: {a.origin} / {b.origin}"
            )
        if a.text != b.text:
            raise ValueError(f"Note text mismatch at note {n + 1}")
    explained = {note.index for note in right.notes if note.text}
    for i, verse in enumerate(right.verses):
        if not verse.body and i not in explained:
            raise ValueError(
                f"Unexplained empty verse at {verse.chapter}:{verse.label}"
            )
    right.aliases = left.aliases
    right.diagnostics.extend(left.diagnostics)
    return right
