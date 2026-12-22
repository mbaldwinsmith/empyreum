"""Independent spot checks of the pinned XML. No production parser imports."""

import json
from pathlib import Path
from xml.parsers import expat
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
cases = json.loads((ROOT / "tests/fixtures/readings.json").read_text())


def excerpt(data, wanted):
    found = {}
    current = None
    depth = 0

    def start(tag, attrs):
        nonlocal current, depth
        if tag == "book":
            state["book"] = attrs["id"]
        if tag == "c":
            state["chapter"] = attrs["id"]
        if tag == "v":
            key = (state["book"], state["chapter"], attrs["id"])
            if key in wanted:
                assert key not in found
                found[key] = current = []
        if tag == "ve":
            current = None
        if tag in ("f", "x"):
            depth += 1

    def end(tag):
        nonlocal depth
        if tag in ("f", "x"):
            depth -= 1

    def collect(txt):
        if current is not None and depth == 0:
            current.append(txt)

    state = {}
    parser = expat.ParserCreate()
    parser.StartElementHandler, parser.EndElementHandler = start, end
    parser.CharacterDataHandler = collect
    parser.ParseFile(data)
    return {k: " ".join("".join(v).split()) for k, v in found.items()}


def test_readings():
    for row in cases["invocations"]:
        src = row["source"]
        expected = {
            (row["book"], row["chapter"], row[word]): word
            for word in ("works", "angels", "heavens")
        }
        expected.update(
            {
                (b, c, label): text
                for edition, b, c, label, text in cases["text"]
                if edition == src
            }
        )
        with (
            ZipFile(ROOT / f"dev/import-kit/{src}.xml.zip") as z,
            z.open(f"{src}_usfx.xml") as stream,
        ):
            got = excerpt(stream, expected)
        for key, word in expected.items():
            assert word.casefold() in got[key].casefold(), (src, key, got[key])
