"""Printed address metadata from the historical editions. Never publish note prose."""

import json
import re
from collections import Counter, defaultdict
from html import unescape
from urllib.parse import unquote

from .patristic_parallels import pin, verified, words, writings
from .voices import archive, digest, encode


def collection(dist):
    units = list(writings(dist))
    h = pin("history-pin")["sha256"]
    e = pin("early-pin")["sha256"]
    d = pin("voices-pin")["directory"]
    old = verified(dist / "history" / f"collection-{h}.json", h)["units"]
    early = verified(dist / f"early-{e}.json", e)["texts"]
    directory = verified(dist / "voices" / f"{d}.json", d)["units"]
    urls = (
        [u["url"] for u in old]
        + [pin("incarnation")["source"]]
        + [t["links"][0]["url"] for t in early]
        + [u["url"] for u in directory]
    )
    return units, urls


strip = re.compile(r"<[^>]*>")


def clean(s):
    return " ".join(unescape(strip.sub("", s)).split())


def anchored(units, urls, z):
    groups = defaultdict(list)
    for i, url in enumerate(urls):
        groups[unquote(url.split("/blob/")[-1])].append(i)
    stats = Counter()
    total = []
    for file, idx in groups.items():
        key = "Writings-Database-" + file
        if key not in z.NameToInfo:
            raise ValueError("Missing source file")
        raw = z.read(key).decode()
        body, _, notes = raw.partition('<section class="notes"')
        notes = {
            i: clean(t)
            for i, t in re.findall(
                r'<span id="fn(\d+)">\s*<a [^>]*>.*?</a>(.*?)</span>', notes, re.S
            )
        }
        stats["files"] += 1
        stats["notes"] += len(notes)
        if not notes:
            continue
        refs = defaultdict(list)
        for u in idx:
            for p, para in enumerate(units[u][1], 1):
                w = words(para)
                for i in range(8, len(w) + 1):
                    refs[" ".join(w[i - 8 : i])].append((u, p, i))
        body = re.sub(
            r'<sup>\s*<a href="#fn(\d+)"[^>]*>.*?</a>\s*</sup>',
            r" ⟦\1⟧ ",
            body,
            flags=re.S,
        )
        body = unescape(strip.sub(" ", body))
        parts = re.split("⟦(\\d+)⟧", body)
        previous = []
        for i in range(1, len(parts), 2):
            previous = (previous + words(parts[i - 1]))[-8:]
            if parts[i] not in notes:
                continue
            k = " ".join(previous)
            pos = refs.get(k, [])
            if len(pos) != 1:
                stats["ambiguous or absent"] += 1
                continue
            u, p, off = pos[0]
            total.append([u, p, int(parts[i]), off, k, notes[parts[i]]])
            stats["anchored"] += 1
    return total


def unique_notes(z, urls, rows):
    groups = defaultdict(list)
    for row in rows:
        groups[urls[row[0]]].append(row)
    good = []
    bad = []
    for url, rows in groups.items():
        raw = (
            z.read("Writings-Database-" + unquote(url.split("/blob/")[-1]))
            .decode()
            .split('<section class="notes"')[0]
        )
        ids = Counter(re.findall(r'href="#fn(\d+)"', raw))
        body = unescape(strip.sub(" ", re.sub(r"<sup>.*?</sup>", " ", raw, flags=re.S)))
        w = words(body)
        check = Counter(r[4] for r in rows)
        counts = Counter()
        for i in range(8, len(w) + 1):
            s = " ".join(w[i - 8 : i])
            if s in check:
                counts[s] += 1
        for r in rows:
            if ids[str(r[2])] != 1 or counts[r[4]] != 1:
                bad.append(r[:4])
            else:
                good.append(r)
    return good


books = """GEN Gen Genesis
EXO Ex Exod Exodus
LEV Lev Levit Leviticus
NUM Num Numb Numbers
DEU Deut Deuteronomy
JOS Josh Joshua
JDG Judg Judges
RUT Ruth
1SA 1Sam 1Samuel
2SA 2Sam 2Samuel
1KI 1Kings 1Kgs
2KI 2Kings 2Kgs
1CH 1Chron 1Chr 1Chronicles
2CH 2Chron 2Chr 2Chronicles
EZR Ezra
NEH Neh Nehemiah
EST Esth Esther
JOB Job
PSA Ps Psa Pss Psalm Psalms
PRO Prov Proverbs
ECC Eccles Eccl Ecclesiastes
SNG Cant Canticles
ISA Is Isa Isai Isaiah Esaias
JER Jer Jerem Jeremiah
LAM Lam Lamentations
EZK Ezek Ezech Ezekiel
DAN Dan Daniel
HOS Hos Hosea
JOL Joel
AMO Amos
OBA Obad Obadiah
JON Jonah Jonas
MIC Mic Micah
NAM Nah Nahum
HAB Hab Habak Habakkuk
ZEP Zeph Zephaniah
HAG Hag Haggai
ZEC Zech Zechariah
MAL Mal Malachi
TOB Tob Tobit
JDT Judith
WIS Wisd Wisdom
SIR Ecclus Sirach
BAR Bar Baruch
1MA 1Macc 1Maccabees
2MA 2Macc 2Maccabees
MAT Matt Mat Matth Matthew
MRK Mark
LUK Luke
JHN Joh John Jn
ACT Acts
ROM Rom Romans
1CO 1Cor 1Corinthians
2CO 2Cor 2Corinthians
GAL Gal Galatians
EPH Eph Ephes Ephesians
PHP Phil Philip Philippians
COL Col Colossians
1TH 1Thess 1Thes 1Thessalonians
2TH 2Thess 2Thes 2Thessalonians
1TI 1Tim 1Timothy
2TI 2Tim 2Timothy
TIT Tit Titus
PHM Philemon Philem
HEB Heb Hebrews
JAS Jas James
1PE 1Pet 1Peter
2PE 2Pet 2Peter
1JN 1John 1Joh 1Jn
2JN 2John 2Joh 2Jn
3JN 3John 3Joh 3Jn
JUD Jude
REV Rev Revelation Apoc Apocalypse"""
aliases = {a: line.split()[0] for line in books.splitlines() for a in line.split()[1:]}


def roman(i):
    result = ""
    for n, s in [
        (100, "c"),
        (90, "xc"),
        (50, "l"),
        (40, "xl"),
        (10, "x"),
        (9, "ix"),
        (5, "v"),
        (4, "iv"),
        (1, "i"),
    ]:
        result += s * (i // n)
        i %= n
    return result


nums = {roman(i): str(i) for i in range(1, 161)}
pattern = re.compile(
    r"(?<!\w)(?:(I{1,3}|[123])\.?\s*)?([A-Z][a-z]{1,18})\.?\s+([ivxlc]+|[1-9][0-9]{0,2})\s*([.:])\s*([1-9][0-9]{0,2})(?:\s*[-–—]\s*([1-9][0-9]{0,2}))?(?!\d)"
)


def parse(t):
    for m in pattern.finditer(t):
        n, name, c, sep, v, end = m.groups()
        code = aliases.get((str(len(n)) if n and n.startswith("I") else n or "") + name)
        if not code or (c.isdigit() and sep == "."):
            continue
        c = nums.get(c, c)
        if not c.isdigit():
            continue
        yield m, code, c, v, end


def project(dist, z, pub):
    units, urls = collection(dist)
    notes = unique_notes(z, urls, anchored(units, urls, z))
    editions = pub["eds"]
    lookup = defaultdict(list)
    id2code = {}
    for i, (name, e, snap) in enumerate(editions):
        path = dist / "scripture" / snap[9:] / "read.html"
        edition = json.loads(
            path.read_text().split('id="local-readings">')[1].split("</script>")[0]
        )["editions"][0]
        for b in edition["books"]:
            for c in b["chapters"]:
                for v in c["verses"]:
                    if v["kind"] != "text":
                        continue
                    lookup[b["code"], c["label"], v["label"]].append(
                        [i, b["name"], c["label"] + ":" + v["label"], v["id"]]
                    )
                    id2code[i, v["id"]] = b["code"]
    parallel = defaultdict(list)
    for u, p, vi, n, j, count, i, over in pub["hits"]:
        e, b, r, sid = pub["verses"][vi]
        parallel[u, p].append((id2code[e, sid], r, i, i + n, vi))

    results = []
    reject = Counter()

    def add(u, p, foot, off, anchor, t):
        for m, code, c, v, last in parse(t):
            if (
                (last and int(last) < int(v))
                or re.match(r"[A-Za-z]|\s*[-–—]\s*[ivxlc0-9]", t[m.end() :])
                or (last and t[m.end() :].startswith(":"))
            ):
                reject["range or typo"] += 1
                continue
            if (
                m.start()
                and re.search(r"\b(?:[123]|I{1,3})\s*$", t[: m.start()])
                and code == "JHN"
            ):
                reject["numbered"] += 1
                continue
            caution = []
            if code in (
                "PSA",
                "1KI",
                "2KI",
                "1SA",
                "2SA",
                "DAN",
                "JER",
                "SIR",
                "EST",
                "JOL",
                "MAL",
                "BAR",
                "TOB",
                "EZK",
                "ISA",
                "EXO",
                "PRO",
                "SNG",
                "WIS",
                "1CH",
                "2CH",
            ):
                caution.append("Check numbering")
            if last:
                caution.append("Range start only")
            if re.match(r"\s*[,;]\s*(?:and |[0-9]|[ivxlc]+\.)", t[m.end() :]):
                caution.append("Continuation")
            if code in ("ECC", "EZK") or m[2] in [
                "Is",
                "Ex",
                "Bar",
                "Philip",
                "Cant",
                "Jos",
            ]:
                caution.append("Check name")
            options = lookup.get((code, c, v), [])
            if not options:
                caution.append("No literal target")
            alt = []
            support = []
            for b, r, start, end, vi in parallel[u, p]:
                if foot and not (off - 8 <= end <= off):
                    continue
                if b == code and r == c + ":" + v:
                    support.append(vi)
                elif b == code or (code == "DAN" and b == "DAG"):
                    alt.append(vi)
            if alt:
                caution.append("Different label nearby")
            results.append(
                [
                    u,
                    p,
                    foot,
                    off,
                    anchor,
                    t[max(0, m.start() - 80) : m.start()],
                    m[0],
                    t[m.end() : m.end() + 90],
                    code,
                    c + ":" + v,
                    caution,
                    options,
                    support,
                    alt,
                    m.start(),
                ]
            )

    for u, p, foot, off, anchor, t in notes:
        add(u, p, foot, off, anchor, t)
    for u, (unit, paras) in enumerate(units):
        assert unit == pub["units"][u]
        for p, para in enumerate(paras, 1):
            add(u, p, 0, 0, "", para)
    results.sort(key=lambda r: (not r[12], not r[13], r[0], r[1], r[2], r[-1]))
    pack = dict(
        rows=results,
        units=pub["units"],
        verses=pub["verses"],
        eds=editions,
        urls=urls,
        prefix="#w1/"
        + pin("history-pin")["directory"]
        + "/"
        + pin("early-pin")["sha256"]
        + "/",
    )

    return pack


def compact(pack):
    # Each target exists in one snapshot. Only print the address and its provenance.
    targets = {}
    rows = []
    for (
        u,
        p,
        f,
        off,
        anchor,
        left,
        printed,
        right,
        code,
        ref,
        flags,
        links,
        same,
        alt,
        pos,
    ) in pack["rows"]:
        ids = [targets.setdefault(tuple(link), len(targets)) for link in links]
        rows.append([u, p, f, off, printed, flags, ids, same, alt, pos])
    return encode(dict(targets=list(targets), rows=rows, urls=pack["urls"]))


def release(dist, store, fetch, commit):
    config = pin("printed-pin")
    wording = pin("concordance-pin")
    if (
        config["accepted"] in config["withdrawn"]
        or wording["accepted"] in wording["withdrawn"]
    ):
        return ""
    key = wording["index"]
    pub = verified(dist / f"concordance-{key}.json", key)
    with archive(store, commit, fetch) as z:
        pack = project(dist, z, pub)
    if digest(encode(pack)) != config["accepted"]:
        raise ValueError("Printed references differ from the accepted edition")
    raw = compact(pack)
    key = digest(raw)
    if key != config["index"]:
        raise ValueError("Printed reference projection changed")
    (dist / f"printed-{key}.json").write_bytes(raw)
    return f'<meta name="printed-release" content="{key}">'
