"""Second pass over the archived source grid, independent of the private v1 index."""

import re
from collections import Counter, defaultdict

ADDRESS = re.compile(r"([A-Za-z0-9]+)\.(\d+):(\d+)")
STOP = set(
    "this that with shall will from their they them have been unto into thou thee your mine which when what hath would upon then also those come these himself against".split()
)


def words(text):
    return {w[:5] for w in re.findall("[a-z]{4,}", text.lower()) if w not in STOP}


def supported(anchor, chapter, v):
    # A veto for a proposed address only. Never choose another location by similarity.
    if v not in chapter:
        return False
    matches = len(anchor & chapter[v])
    return matches >= 2 and all(
        matches > len(anchor & chapter.get(v + i, set())) for i in (-2, -1, 1, 2)
    )


def tests_pass(tests, native, numbered):
    """Unknown, relative length and alternative-tradition conditions fail closed."""
    for clause in tests.split("&"):
        term, sep, check = clause.strip().partition("=")
        m = re.fullmatch(r"(\w+)\.(\d+):(\d+|TextBeforeV1)", term, re.I)
        if not m or not sep:
            return False
        b, h, v = m[1].upper(), int(m[2]), m[3]
        labels = native.get((b, h), {})
        if not labels:
            return False
        if not v.isdecimal():
            if b not in numbered or check != "NotExist":
                return False
        elif check == "Exist":
            if int(v) not in labels:
                return False
        elif check == "Last":
            if int(v) != len(labels):
                return False
        else:
            return False
    return True


def step_routes(text, profile, native):
    proposals = defaultdict(set)
    for line in (
        text.split("#DataStart(Expanded)")[1]
        .split("#DataEnd(Expanded)")[0]
        .splitlines()
    ):
        cols = line.split("\t")
        if (
            len(cols) < 9
            or profile["tradition"] not in cols[0].split("+")
            or cols[3] != "Renumber verse"
        ):
            continue
        a, b = map(ADDRESS.fullmatch, cols[1:3])
        if (
            not a
            or not b
            or a[1] != b[1]
            or a[1].upper() not in profile["numberedTitles"]
        ):
            continue
        if tests_pass(cols[8], native, profile["numberedTitles"]):
            proposals[b[1].upper(), int(b[2]), int(b[3])].add((int(a[2]), int(a[3])))
    return {
        key: next(iter(values)) for key, values in proposals.items() if len(values) == 1
    }


def guide_routes(series, standard, ed):
    result = {}
    for spec in series:
        spans = spec["spans"]
        if spec["group"] or ed not in spans or standard not in spans:
            continue

        def addresses(key):
            h, v = spans[key].split(":")
            start, _, stop = v.partition("-")
            return [(int(h), i) for i in range(int(start), int(stop or start) + 1)]

        for (c, v), dest in zip(addresses(standard), addresses(ed), strict=True):
            result[spec["book"], c, v] = dest
    return result


def inventory(edition):
    # Retain only chapters whose address slots really are 1..n in reading order.
    return {
        (b.code, int(c.label)): {
            i: words(v.text) for i, v in enumerate(c.verses, 1) if v.kind == "text"
        }
        for b in edition.books
        for c in b.chapters
        if c.label.isdecimal()
        and all(
            v.label == str(i) and v.kind == "text" for i, v in enumerate(c.verses, 1)
        )
    }


def address_map(ed, config, series, tv, edition, standard, limits, warnings):
    profile = config["profiles"][ed]
    native = inventory(edition)
    regular = ed == config["standard"]
    rules = {} if regular else step_routes(tv, profile, native)
    known = {} if regular else guide_routes(series, config["standard"], ed)
    # Keep real but gapped chapters as individual readable slots in the standard.
    if regular:
        native = standard
    for b, c, start, stop, h, v, evidence in profile["changes"]:
        if not evidence:
            raise ValueError("Missing route evidence")
        for i in range(start, stop + 1):
            known[b, c, i] = (h, v + i - start)
    whole = {}
    for book, h, lo, hi in profile.get("whole", []):
        for i in range(lo, hi + 1):
            whole[book, h, i] = (lo, hi)
            known[book, h, i] = (h, i)
    mapping = {}
    for (book, ch), last in limits.items():
        key = f"{book}.{ch}"
        local = native.get((book, ch), {})
        if regular and [last, len(local)] != profile["counts"].get(key, [last, last]):
            raise ValueError(f"Unexpected English address boundary {key}")
        for verse in range(1, last + 1):
            src = (book, ch, verse)
            if verse in profile.get("exclude", {}).get(key, []):
                continue
            if src in known:
                dest = known[src]
            elif regular or (book, ch) not in warnings:
                dest = (ch, verse)
            else:
                if book in profile["numberedTitles"]:
                    if src not in rules:
                        continue
                    dest = rules[src]
                elif len(local) == last:
                    dest = ch, verse
                else:
                    continue
                anchor = standard[book, ch].get(verse)
                if not anchor or not supported(
                    anchor, native.get((book, dest[0]), {}), dest[1]
                ):
                    continue
            if native.get((book, dest[0]), {}).get(dest[1]) is not None:
                mapping[src] = dest
    return mapping, native, whole


def project_span(book, c, v, h, u, limits, mapping, native, whole):
    """Every source member must have an adjacent readable native destination."""
    last = None
    if (h, u) < (c, v):
        return False
    for chapter in range(c, h + 1):
        start = v if chapter == c else 1
        end = u if chapter == h else limits[book, chapter]
        for i in range(start, end + 1):
            block = whole.get((book, chapter, i))
            if block and (start > block[0] or end < block[1]):
                return False
            dest = mapping.get((book, chapter, i))
            if not dest:
                return False
            if last:
                a, b = last
                expected = (a + 1, 1) if b == len(native[book, a]) else (a, b + 1)
                if dest != expected:
                    return False
            last = dest
    return last is not None


def compress(mapping, codes, *, complete=False):
    runs = []
    for (b, c, v), (d, w) in sorted(mapping.items()):
        if not complete and (c, v) == (d, w):
            continue
        if runs:
            a, h, first, end, j, start = runs[-1]
            if (a, h, end + 1, j, start + v - first) == (codes[b], c, v, d, w):
                runs[-1][3] = v
                continue
        runs.append([codes[b], c, v, v, d, w])
    return runs


def safe_runs(routes, codes, whole, cautions):
    """Use only unique, independently navigable locations in each revision."""
    counts = Counter((b, *dest) for (b, _, _), dest in routes.items())
    excluded = {
        (b, c, i)
        for b, c, lo, hi, _ in cautions
        for i in range(lo, hi + 1)
    }
    safe = {
        key: dest
        for key, dest in routes.items()
        if key not in whole and key not in excluded and counts[(key[0], *dest)] == 1
    }
    return compress(safe, codes, complete=True)


def reconcile(db, editions, books, readings, config, series, tv, rows, limits, places=None):
    if (
        len(limits) != config["sourceChapters"]
        or sum(limits.values()) != config["sourceSlots"]
    ):
        raise ValueError("Unexpected source grid")
    codes = {b: i for i, (_, b) in enumerate(books)}
    data = {e.source.id.removeprefix("edition:"): e for e in readings.editions}
    standard = {}
    for b in data[config["standard"]].books:
        if b.code not in codes:
            continue
        for c in b.chapters:
            if not all(v.label == str(i) for i, v in enumerate(c.verses, 1)):
                raise ValueError("Irregular English grid")
            standard[b.code, int(c.label)] = {
                i: words(v.text) if v.kind == "text" else None
                for i, v in enumerate(c.verses, 1)
            }
    warnings = {
        (b, int(h))
        for b, h in db.execute("select distinct book,chapter from caution")
        if h.isdecimal()
    }
    moves = []
    report = {}
    db.execute(
        "CREATE TABLE navigation(line INTEGER PRIMARY KEY, original INTEGER, eligible INTEGER)"
    )
    for bit, ed in enumerate(editions):
        routes, native, whole = address_map(
            ed, config, series, tv, data[ed], standard, limits, warnings
        )
        moves.append(compress(routes, codes))
        if places is not None:
            places[data[ed].source.id + "/" + data[ed].source.snapshot] = safe_runs(
                routes, codes, whole, config["cautions"]
            )
        present = {b.code for b in data[ed].books}
        counts = Counter()
        for row in rows:
            line, _, _, a, c, v, b, d, w, e, u = row
            ab, bb = books[a][1], books[b][1]
            if ab not in present or bb not in present:
                counts["absent-book"] += 1
            elif (
                (ab, c, v) in routes
                and (ab, c, v) not in whole
                and project_span(bb, d, w, e, u, limits, routes, native, whole)
            ):
                row[2] |= 1 << bit
                counts["candidate"] += 1
            else:
                counts["review"] += 1
        report[ed] = dict(counts)
    return moves, report
