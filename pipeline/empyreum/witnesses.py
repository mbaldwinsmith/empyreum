"""Pinned language adapters. Each book yields ordered (chapter, verse, parts).
Strings are punctuation or layout. Word objects retain the source spelling.
"""

import html
import re
import struct
import unicodedata as ud
import zlib
from collections import defaultdict
from dataclasses import dataclass
from itertools import groupby
from xml.etree import ElementTree as ET


@dataclass
class Word:
    raw: str
    form: str
    source: str = ""
    analyses: tuple = ()  # (lemma, grammar, normalisation), never a translation
    variant: str = ""


def nfc(text):
    return ud.normalize("NFC", text)


def key(text, mode):
    if mode in ("exact", "lemma"):
        return nfc(text)
    if mode not in ("relaxed", "classical"):
        raise ValueError("Unknown spelling mode")
    value = (
        "".join(
            ch
            for ch in ud.normalize("NFD", text)
            if not ud.category(ch).startswith("M")
        )
        .lower()
        .replace("ς", "σ")
        .replace("æ", "ae")
        .replace("œ", "oe")
        .replace("ʼ", "’")
    )
    if mode == "classical":
        value = value.replace("j", "i").replace("v", "u")
    return value


def hebrew(archive):
    paths = [
        n
        for n in archive.namelist()
        if "/wlc/" in n and n.endswith(".xml") and not n.endswith("/VerseMap.xml")
    ]

    def book_order(path):
        with archive.open(path) as stream:
            first = next(w for _, w in ET.iterparse(stream) if w.tag.endswith("}w"))
            return int(first.attrib["id"][:2])

    for path in sorted(paths, key=book_order):
        doc = ET.fromstring(archive.read(path))
        book = path.split("/")[-1][:-4]
        rows = []
        for v in doc.findall(".//{*}verse"):
            b, chapter, label = v.attrib["osisID"].split(".")
            if b != book:
                raise ValueError("Unexpected OSIS book")
            parts = []

            def append(element, variant=""):
                raw = "".join(element.itertext())
                if element.tag.endswith("}seg"):
                    parts.append(raw)
                    return
                if not element.tag.endswith("}w"):
                    raise ValueError("Unexpected word element")
                if parts and parts[-1] != "־":
                    parts.append(" ")
                analysis = (element.get("lemma", ""), element.get("morph", ""), "")
                parts.append(
                    Word(
                        raw,
                        raw.replace("/", ""),
                        element.get("id", ""),
                        (analysis,),
                        variant or element.get("type", ""),
                    )
                )

            for child in v:
                if child.tag.endswith("}note"):
                    for reading in child.findall(".//{*}rdg"):
                        for w in reading:
                            append(w, reading.get("type", "variant"))
                else:
                    append(child)
            if sum(isinstance(p, Word) for p in parts) != len(v.findall(".//{*}w")):
                raise ValueError(f"Unaccounted Hebrew reading at {v.get('osisID')}")
            rows.append((chapter, label, parts))
        yield book, rows


def swete(archive):
    for path in sorted(archive.namelist()):
        if "/data/" not in path or not path.endswith(".txt"):
            continue
        number, book, _ = path.split("/")[-1].split(".")
        lines = (
            s.split() for s in archive.read(path).decode().splitlines() if s.strip()
        )
        rows = []
        # Only consecutive rows form one run. The same label may recur later.
        for ref, group in groupby(lines, lambda a: a[0]):
            b, chapter, label = ref.split(".")
            if int(b) != int(number):
                raise ValueError(f"Wrong Swete book at {ref}")
            parts = []
            for _, raw in group:
                form = raw.strip('.,··;;:!?“”()[]«»—†"')
                if parts:
                    parts.append(" ")
                parts.append(Word(raw, form) if form else raw)
            rows.append((chapter, label, parts))
        yield book, rows


NT = "Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split()


def greek(archive, morphology):
    """Use Faithlife wording, checking MorphGNT at each native address."""
    files = sorted(n for n in morphology.namelist() if n.endswith("-morphgnt.txt"))
    for num, (book, path) in enumerate(zip(NT, files, strict=True), 1):
        forms = defaultdict(list)
        for line in morphology.read(path).decode().splitlines():
            ref, pos, parse, _, form, normal, lemma = line.split()
            if int(ref[:2]) != num:
                raise ValueError("Wrong MorphGNT book")
            forms[(str(int(ref[2:4])), str(int(ref[4:6])))].append(
                (form, lemma, pos + " " + parse, normal)
            )
        (xml,) = (
            n for n in archive.namelist() if n.endswith("/sblgnt/xml/" + book + ".xml")
        )
        doc = ET.fromstring(archive.read(xml))
        rows = []
        previous = None
        for tag in doc.iter():
            if tag.tag == "verse-number":
                chapter, label = tag.attrib["id"].split()[-1].split(":")
                parts = []
                rows.append((chapter, label, parts))
            elif tag.tag == "prefix":
                parts.append(tag.text or "")
            elif tag.tag == "suffix" and tag.text:
                parts.append(tag.text)
            elif tag.tag == "w":
                if (
                    parts
                    and (isinstance(parts[-1], Word) or not parts[-1].endswith(" "))
                    and previous != "prefix"
                ):
                    parts.append(" ")
                parts.append(Word(tag.text, tag.text))
            previous = tag.tag
        for chapter, label, parts in rows:
            tokens = [p for p in parts if isinstance(p, Word)]
            for word, (form, lemma, grammar, normal) in zip(
                tokens, forms.pop((chapter, label)), strict=True
            ):
                if nfc(word.form).replace("ʼ", "’").lower() != nfc(form).lower():
                    raise ValueError(f"Greek mismatch at {book} {chapter}:{label}")
                word.analyses = ((lemma, grammar, normal),)
        if forms:
            raise ValueError("Unused MorphGNT rows")
        yield book, rows


def latin(archive):
    """Pinned VulgClementine zText with native chapter headers and verse slots."""
    for test in ("ot", "nt"):

        def read(ext):
            return archive.read(f"modules/texts/ztext/vulgclementine/{test}.{ext}")

        data = read("bzz")
        blocks = []
        for start, size, expected in struct.iter_unpack("<III", read("bzs")):
            block = zlib.decompress(data[start : start + size])
            if len(block) != expected:
                raise ValueError("Bad zText block")
            blocks.append(block)
        book = None
        rows = []
        slots = list(struct.iter_unpack("<IIH", read("bzv")))
        last = max(i for i, (_, _, n) in enumerate(slots) if n)
        for i, (index, off, size) in enumerate(slots[: last + 1]):
            if i < 2:
                continue
            raw = blocks[index][off : off + size]
            if len(raw) != size:
                raise ValueError("Bad zText offset")
            line = raw.decode()
            header = re.search(r'<div osisID="([^"]+)"[^>]*type="book"', line)
            if header:
                if book:
                    yield book, rows
                book = header[1]
                rows = []
                chapter = None
                continue
            ch = re.search(r'<chapter [^>]*osisID="([^"]+)"', line)
            if ch:
                source, chapter = ch[1].split(".")
                if source != book:
                    raise ValueError("Bad Latin book header")
                verse = 0
                continue
            if not book or not chapter:
                raise ValueError("Missing Latin chapter")
            verse += 1
            # Editorial headings remain in the archive, separate from running text.
            line = re.sub(r"<title\b[^>]*>.*?</title>", " ", line)
            text = html.unescape(re.sub("<[^>]*>", "", line)).strip()
            parts = [
                Word(s, s) if s.isalpha() else s
                for s in re.findall(r"[^\W\d_]+|[\W\d_]+", text)
            ]
            rows.append((chapter, str(verse), parts))
        yield book, rows
