"""An independent archive denominator. Do not infer a canon from a filename."""

import re
from collections import Counter
from pathlib import Path
from xml.parsers import expat
from zipfile import ZipFile

from .registry import Edition


def xml_counts(stream):
    """Count milestones without constructing a tree or flattening verse text."""
    books = []
    active = None

    def start(tag, attrs):
        nonlocal active
        if tag == "book":
            if active is not None:
                raise ValueError("Nested USFX book")
            active = {"code": attrs.get("id", ""), "verses": 0}
            books.append(active)
        elif tag == "v":
            if active is None:
                raise ValueError("Verse outside USFX book")
            active["verses"] += 1

    def end(tag):
        nonlocal active
        if tag == "book":
            active = None

    def reject(*_):
        raise ValueError("Unexpected DTD in USFX")

    parser = expat.ParserCreate()
    parser.StartDoctypeDeclHandler = reject
    parser.StartElementHandler = start
    parser.EndElementHandler = end
    parser.ParseFile(stream)
    return books


def members(path: Path, fmt: str):
    output = []
    with ZipFile(path) as z:
        for info in z.infolist():
            name = info.filename
            item = {
                "name": name,
                "bytes": info.file_size,
                "kind": "unknown",
                "books": [],
            }
            if fmt == "usfm" and name.lower().endswith(".usfm"):
                text = z.read(info).decode("utf-8-sig")
                ids = re.findall(r"(?m)^\\id[ \t]+(\S+)", text)
                if len(ids) == 1:
                    item["books"] = [
                        {"code": ids[0], "verses": len(re.findall(r"\\v\s+\S+", text))}
                    ]
            elif fmt == "usfx" and name.lower().endswith("_usfx.xml"):
                with z.open(info) as stream:
                    item["books"] = xml_counts(stream)
                if item["books"]:
                    item["kind"] = "collection"
            elif (
                name.endswith(
                    (
                        ".asc",
                        ".css",
                        "metadata.xml",
                        "BookNames.xml",
                        "-VernacularAdditional.xml",
                        "-VernacularParms.xml",
                    )
                )
                or name == "copr.htm"
            ):
                item["kind"] = "auxiliary"
            output.append(item)
    return output


def inventory(edition: Edition, usfm: Path, usfx: Path):
    report = {}
    problems = []
    for fmt, path in [("usfm", usfm), ("usfx", usfx)]:
        files = members(path, fmt)
        names = Counter(f["name"] for f in files)
        books = [b for f in files for b in f["books"]]
        counts = Counter(b["code"] for b in books)
        expected = {}
        for f in files:
            for b in f["books"]:
                code = b["code"]
                if not code:
                    kind = "unknown"
                elif counts[code] > 1:
                    kind = "duplicate"
                elif b["verses"] > 0:
                    kind = "scripture"
                    expected[code] = b["verses"]
                else:
                    kind = edition.non_scripture.get(code, "unknown")
                b["kind"] = kind
                if code in edition.forms:
                    b["form"] = edition.forms[code]
                if fmt == "usfm":
                    f["kind"] = kind
                if kind in ("duplicate", "unknown"):
                    problems.append(f"{fmt} {kind} book {code} in {f['name']}")
            if names[f["name"]] > 1:
                f["kind"] = "duplicate"
            if f["kind"] in ("duplicate", "unknown"):
                problems.append(f"{fmt} {f['kind']} member {f['name']}")
        if not expected:
            problems.append(f"No Scripture found in {fmt}")
        report[fmt] = {"files": files, "expected": expected}
    left = report["usfm"]["expected"]
    right = report["usfx"]["expected"]
    for code in sorted(left.keys() | right.keys()):
        if left.get(code) != right.get(code):
            problems.append(
                f"{code} count mismatch {left.get(code)} vs {right.get(code)}"
            )
    report["problems"] = problems
    return report
