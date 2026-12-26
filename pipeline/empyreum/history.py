"""Offline review of a bounded selection of patristic texts."""

import hashlib
import json
import re
import zipfile
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


class Writing(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.omit = None
        self.closed = False
        self.active = False

    def handle_starttag(self, tag, attrs):
        if self.omit:
            return
        if tag == "article":
            self.active = True
        if tag in ("section", "sup", "h1"):
            self.omit = tag
        if tag in ("br", "p", "h2", "h3", "div", "li"):
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag == self.omit:
            self.omit = None
        if tag == "article" and self.active and not self.omit:
            self.active = False
            self.closed = True

    def handle_data(self, s):
        if self.active and not self.omit:
            self.parts.append(s.replace("\n", " "))

    def extract(self, s):
        self.feed(s)
        self.close()
        return [
            " ".join(p.split()) for p in "".join(self.parts).splitlines() if p.strip()
        ]


def plain(el):
    if el.tag == "note":
        return ""
    return (el.text or "") + "".join(plain(child) + (child.tail or "") for child in el)


def shingles(s):
    words = re.findall("[a-z]+", s.lower().replace("æ", "ae").replace("œ", "oe"))
    return [" ".join(words[i : i + 7]) for i in range(len(words) - 6)]


def references(home, cfg, v):
    raw = (home / f"npnf{v}.xml").read_bytes()
    if sha(raw) != cfg["volumes"][str(v)]:
        raise ValueError("Changed comparison volume")
    tag = "div3" if v in (103, 104, 113, 212) else "div2"
    lookup = {}
    headings = {}
    witnesses = {}
    for el in ET.fromstring(raw).iter(tag):
        token = el.get("id")
        grams = shingles(plain(el))
        if len(grams) < 130:
            continue
        heading_el = el.find("scripCom")
        if heading_el is not None and heading_el.get("parsed"):
            headings[token] = heading_el.get("parsed").split("|")[1:4]
        witnesses[token] = Counter(grams)
        for gram in grams:
            if lookup.setdefault(gram, token) != token:
                lookup[gram] = None
    return lookup, witnesses, headings


def match(ps, lookup, witnesses):
    grams = shingles(" ".join(ps))
    if len(grams) < 150:
        return None
    votes = [lookup.get(g) for g in grams]
    c = Counter(votes)
    c.pop(None, None)
    if not c:
        return None
    token, _ = c.most_common(1)[0]
    # Repeating a passage cannot compensate for a missing part of the witness.
    n = sum(
        (
            Counter(g for g in grams if lookup.get(g) == token) & witnesses[token]
        ).values()
    )
    return (
        token,
        round(n / len(grams), 3),
        round(n / witnesses[token].total(), 3),
        token in votes[:100],
        token in votes[-100:],
    )


def scan(home, cfg):
    with zipfile.ZipFile(home / "writings.zip") as z:
        if z.comment.decode() != cfg["commit"]:
            raise ValueError("Unexpected archive revision")
        root = z.namelist()[0]
        dirs = defaultdict(list)
        for path in z.namelist():
            if path.endswith(".html"):
                dirs[path[len(root) :].rsplit("/", 1)[0]].append(path)
        for v in sorted({s["volume"] for s in cfg["series"]}):
            lookup, witnesses, headings = references(home, cfg, v)
            for s in cfg["series"]:
                if s["volume"] != v:
                    continue
                for name in sorted(dirs[s["path"]]):
                    path = name[len(root) :]
                    title = Path(path).stem
                    raw = z.read(name)
                    m = re.fullmatch(s["unit"] + r" (\d+)\b.*", title)
                    p = Writing()
                    ps = p.extract(raw.decode())
                    if ps and ("Public domain" in ps[0] or "ISBN" in ps[0]):
                        ps.pop(
                            0
                        )  # modern bibliography prepended to some transcriptions
                    result = match(ps, lookup, witnesses) if m else None
                    yield (
                        s,
                        path,
                        sha(raw),
                        int(m[1]) if m else None,
                        ps,
                        p.closed,
                        result,
                        headings.get(result[0]) if result else None,
                    )
            del lookup


def roman(n):
    out = ""
    for size, letter in (
        (50, "L"),
        (40, "XL"),
        (10, "X"),
        (9, "IX"),
        (5, "V"),
        (4, "IV"),
        (1, "I"),
    ):
        q, n = divmod(n, size)
        out += q * letter
    return out


def heading(s, line, native):
    """Only an explicit opening address, never expand a range or inherit a chapter."""
    if not s["book"]:
        return None
    m = re.match(
        r"(?i)(?:"
        + s["prefix"]
        + r")\.?\s+(?:chapter )?([IVXL]+|\d+)(?:\.|:|,\s*verse)\s*(\d+)\b",
        line,
    )
    if not m:
        return None
    chapter = m[1].upper()
    if not chapter.isdigit():
        chapter = next((str(i) for i in range(1, 51) if roman(i) == chapter), "")
    key = (s["book"], chapter, m[2])
    if not native.get(key):
        return None
    return dict(
        label=key[0] + " " + chapter + ":" + key[2],
        printed=m[0],
        sid="segment:" + native[key],
    )


def disagreement(s, ref, comparison):
    if not ref or not comparison:
        return None
    book, chapter, verse = comparison
    other = book + " " + chapter + ":" + verse
    if (
        re.fullmatch(s["prefix"], book, re.I)
        and ref["label"] == s["book"] + " " + chapter + ":" + verse
    ):
        return None
    return ref["printed"] + " · comparison index " + other


def validate_period(p):
    if (
        p["kind"] not in {"event", "reception", "manuscript", "edition"}
        or not p["name"].strip()
        or not isinstance(p["dates"], list)
    ):
        raise ValueError("Invalid period")
    for d in p["dates"]:
        if not (
            type(d["start"]) is type(d["end"]) is int
            and 0 < d["start"] <= d["end"]
            and type(d["approx"]) is bool
            and d["credit"].strip()
            and d["url"].startswith("https://")
        ):
            raise ValueError("Invalid chronology")


def reason(n, ps, closed, result):
    if not n:
        return "Outside numbered series"
    if not closed or any("�" in p for p in ps):
        return "Encoding or boundary"
    if not result:
        return "No comparable section"
    _, forward, reverse, first, last = result
    if not first or not last or not (0.9 <= forward <= 1 and 0.9 <= reverse <= 1):
        return "Section or text differs"
    return ""


def project(home, cfg, source, native):
    import sqlite3
    from urllib.parse import quote

    db = sqlite3.connect(":memory:")
    db.execute(
        "create table review(path text primary key, digest text, comparison text, reason text, body text)"
    )
    inventory = {}
    units = []
    exceptions = []
    periods = list(cfg["events"])
    seen = set()
    for s, path, digest, n, ps, closed, result, comparison in scan(home, cfg):
        inventory[path] = digest
        problem = reason(n, ps, closed, result)
        if not problem and s["unit"] == "Lecture" and n >= 19:
            problem = "Attribution requires review"
        url = (
            "https://github.com/HistoricalChristianFaith/Writings-Database/blob/"
            + cfg["commit"]
            + "/"
            + quote(path)
        )
        db.execute(
            "insert into review values(?,?,?,?,?)",
            (
                path,
                digest,
                json.dumps(result),
                problem,
                None if problem else json.dumps(ps, ensure_ascii=False),
            ),
        )
        if problem:
            exceptions.append(dict(path=path, reason=problem, url=url))
            continue
        v = s["volume"]
        token = result[0]
        if (v, token) in seen:
            raise ValueError("Repeated comparison section")
        seen.add((v, token))
        name = s["path"].split("/")[0] + " · " + s["label"]
        dates = s["dates"] if n <= s.get("through", n) else []
        period = dict(kind="reception", name=name, dates=dates)
        if period not in periods:
            periods.append(period)
        ref = heading(s, ps[0], native)
        conflict = disagreement(s, ref, comparison)
        units.append(
            dict(
                number=n,
                title=Path(path).stem,
                kind=s["unit"],
                period=periods.index(period),
                credit=s["credit"],
                url=url,
                digest=digest,
                volume=v,
                section=token,
                match=result[1:3],
                paragraphs=ps,
                ref=None if conflict else ref,
                conflict=conflict,
                compared=bool(comparison),
            )
        )
    if sha(json.dumps(inventory, sort_keys=True).encode()) != cfg["inventory"]:
        raise ValueError("Changed file inventory")
    for p in periods:
        validate_period(p)
    units.sort(key=lambda u: (periods[u["period"]]["name"], u["number"]))
    db.commit()
    with sqlite3.connect(home / "history.sqlite") as target:
        db.backup(target)
    db.close()
    return dict(
        version=1,
        edition=source["edition"],
        snapshot=source["snapshot"],
        periods=periods,
        units=units,
        exceptions=exceptions,
    )


def build(home):
    from .reception import addresses, checked, encode

    source = json.loads((ROOT / "sources/reception.json").read_text())
    cfg = json.loads((ROOT / "sources/history.json").read_text())
    data = project(home, cfg, source, addresses(source, ROOT / "web/dist"))
    path = ROOT / "web/dist/scripture" / source["snapshot"].split(":")[1] / "index.json"
    index = json.loads(checked(path, source["index_sha256"]).read_bytes())
    books = {s["book"] for s in cfg["series"]}
    data["books"] = {code: name for code, name, _, _ in index if code in books}
    payload = encode(data)
    (home / "review.json").write_bytes(payload)
    print(
        len(data["units"]),
        Counter(u["kind"] for u in data["units"]),
        sum(bool(u["ref"]) for u in data["units"]),
        len(payload),
        sha(payload),
    )


if __name__ == "__main__":
    build(ROOT / ".local/history")
