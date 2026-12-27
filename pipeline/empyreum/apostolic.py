"""Prepare H18 reading candidates only. No release path or inferred Scripture links."""

import json
import re
import zipfile
from collections import Counter
from urllib.parse import quote
from xml.etree import ElementTree as ET

from .history import ROOT, Writing, plain, sha, shingles


def compare(lines, witness):
    a, b = Counter(shingles(" ".join(lines))), Counter(shingles(witness))
    n = (a & b).total()
    if not a or not b:
        raise ValueError("Missing text")
    return [round(n / a.total(), 4), round(n / b.total(), 4)]


def shorter(lines, section):
    """Require per-section agreement with ANF's first column, including the greeting."""
    blocks = [section] + list(section.findall("div3"))
    result = []
    i = 0
    for el in blocks:
        # Ephesians XX has distinct captions and two consecutive sections.
        if el.get("id") == "v.ii.xxi":
            continue
        single = el.get("id") == "v.ii.xx"
        heading = lines[i]
        a, b = lines[i + 1 + single : i + 3 + single]
        first = plain(el.find("p"))
        if min(compare([a.replace("Moeander", "Maeander")], first)) < 0.85:
            raise ValueError("First column mismatch " + el.get("id"))
        if el != section:
            result.append(heading)
        result.append(a)
        i += 3 + single
    if i != len(lines):
        raise ValueError("Unassigned paragraph")
    return result


def candidate(item, sections, z, inventory):
    v = item["volume"]
    el = sections[v, item["section"]]
    lines = []
    links = []
    for path in item["paths"]:
        raw = z.read(z.namelist()[0] + path)
        inventory[path] = sha(raw)
        links.append(
            dict(
                path=path,
                digest=sha(raw),
                url="https://github.com/HistoricalChristianFaith/Writings-Database/blob/"
                + z.comment.decode()
                + "/"
                + quote(path),
            )
        )
        parser = Writing()
        source = re.sub(r"(</h[23]>)", r"\1<br/>", raw.decode())
        parts = parser.extract(source)
        if not parser.closed or not parts or "�" in source:
            raise ValueError("Incomplete input " + path)
        lines.extend(parts)
    if v == 7:
        # The editorial Elucidations follow the sixteen chapters in the witness.
        for child in list(el):
            if child.get("title", "").startswith("Elucidations"):
                el.remove(child)
    if item["paired"]:
        lines = shorter(lines, el)
    else:
        lines = lines[item["skip"] :]
    witness = plain(el)
    if item["paired"]:
        witness = " ".join(
            plain(x.find("p"))
            for x in [el] + list(el.findall("div3"))
            if x.get("id") != "v.ii.xxi"
        )
        body = [s for s in lines if not s.startswith(("Chapter ", "Conclusion."))]
    else:
        body = lines
    scores = compare(body, witness)
    return dict(
        title=item["title"],
        credit=item["credit"],
        volume=v,
        section=item["section"],
        links=links,
        scores=scores,
        lines=lines,
    )


def project(home):
    cfg = json.loads((ROOT / "sources/apostolic.json").read_bytes())
    sections = {}
    for v, pin in cfg["volumes"].items():
        raw = (home / f"anf0{v}.xml").read_bytes()
        if sha(raw) != pin:
            raise ValueError("Changed comparison volume")
        for el in ET.fromstring(raw).iter("div2"):
            sections[int(v), el.get("id")] = el
    inventory = {}
    with zipfile.ZipFile(home / "writings.zip") as z:
        if z.comment.decode() != cfg["commit"]:
            raise ValueError("Wrong archive")
        entries = [candidate(item, sections, z, inventory) for item in cfg["texts"]]
    if sha(json.dumps(inventory, sort_keys=True).encode()) != cfg["inventory"]:
        raise ValueError("Changed inventory")
    for item in entries:
        if min(item["scores"]) < 0.9:
            raise ValueError("Text discrepancy " + item["title"])
    return entries
