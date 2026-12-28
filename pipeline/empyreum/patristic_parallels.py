"""Project accepted English word parallels against the actual published books."""
import json
import re
from collections import defaultdict
from pathlib import Path

from .voices import digest, encode

SRC = Path(__file__).resolve().parents[2] / "web/src"
TOKEN = re.compile(r"[^\W_]+(?:['’][^\W_]+)*")


def pin(name):
    return json.loads((SRC / (name + ".json")).read_bytes())


def verified(path, key):
    data = path.read_bytes()
    if digest(data) != key:
        raise ValueError("Changed concordance source")
    return json.loads(data)


def writings(dist):
    key = pin("history-pin")["sha256"]
    old = verified(dist / "history" / f"collection-{key}.json", key)
    for u in old["units"]:
        yield [old["periods"][u["period"]]["name"], u["title"], u["digest"], "History"], u["paragraphs"]
    inc = pin("incarnation")
    key = inc["sha256"]
    yield [inc["author"], inc["title"], key, "History"], verified(dist / f"incarnation-{key}.json", key)
    key = pin("early-pin")["sha256"]
    for t in verified(dist / f"early-{key}.json", key)["texts"]:
        yield [t["credit"], t["title"], t["links"][0]["digest"], "Early"], t["lines"]
    root = dist / "voices"
    key = pin("voices-pin")["directory"]
    directory = verified(root / (key + ".json"), key)
    key = directory["bulk"]
    bulk = verified(root / (key + ".json"), key)
    for u in directory["units"]:
        v = u["voice"]
        yield [v["author"], u["title"], u["digest"], v["status"]], bulk[u["body"]]


def words(line):
    return [w.lower().replace("’", "'") for w in TOKEN.findall(line)]


def runs(tokens):
    for i in range(len(tokens) - 9):
        yield i, hash(tuple(tokens[i:i+10]))


def scan(texts, verses):
    # Hashes select possible matches only. Compare all ten tokens before extending.
    first, others, bible = {}, defaultdict(list), []
    for v, verse in enumerate(verses):
        tokens = words(verse[4])
        bible.append(tokens)
        for j, key in runs(tokens):
            if key in first:
                others[key].append((v, j))
            else:
                first[key] = (v, j)
    rows = []
    for u, paragraphs in enumerate(texts):
        for p, paragraph in enumerate(paragraphs, 1):
            line = words(paragraph)
            best = {}
            for i, key in runs(line):
                if key not in first:
                    continue
                for v, j in (first[key], *others.get(key, ())):
                    ref = bible[v]
                    if i and j and line[i-1] == ref[j-1]:
                        continue
                    if line[i:i+10] != ref[j:j+10]:
                        continue
                    n = 10
                    while i+n < len(line) and j+n < len(ref) and line[i+n] == ref[j+n]:
                        n += 1
                    if v not in best or n > best[v][0]:
                        best[v] = (n, i, j)
            for v, (n, i, j) in best.items():
                count = sum(t[:2] == (n, i) for t in best.values())
                rows.append([u, p, v, n, j, count])
    return sorted(rows, key=lambda row: -row[3])


def project(dist, source):
    units, texts = zip(*writings(dist))
    verses = []
    for i, (_, edition, snapshot) in enumerate(source["editions"]):
        path = dist / "scripture" / snapshot.removeprefix("snapshot:") / "read.html"
        data = path.read_text().split('id="local-readings">')[1].split("</script>")[0]
        e, = json.loads(data)["editions"]
        if (e["source"]["id"], e["source"]["snapshot"]) != (edition, snapshot):
            raise ValueError("Wrong edition")
        for b in e["books"]:
            for c in b["chapters"]:
                for v in c["verses"]:
                    if v["kind"] == "text":
                        verses.append([i, b["name"], c["label"] + ":" + v["label"], v["id"], v["text"]])
    rows = scan(texts, verses)
    if digest(encode(dict(editions=source["editions"], rows=rows))) != source["accepted"]:
        raise ValueError("Word scan differs from accepted results")
    selected = sorted({h[2] for h in rows})
    remap = {v: i for i, v in enumerate(selected)}
    hits = []
    by_para = defaultdict(list)
    for u, p, v, n, j, count in rows:
        if min(u, p-1, v, n-10, j, count-1) < 0:
            raise ValueError("Invalid match")
        by_para[u, p].append(len(hits))
        hits.append([u, p, remap[v], n, j, count])
    for (u, p), keys in by_para.items():
        line = words(texts[u][p-1])
        starts = defaultdict(list)
        for i, w in enumerate(line):
            starts[w].append(i)
        for k in keys:
            _, _, v, n, j, _ = hits[k]
            target = words(verses[selected[v]][4])[j:j+n]
            if len(target) != n:
                raise ValueError("Invalid verse span")
            offsets = [i for i in starts[target[0]] if line[i:i+n] == target]
            if not offsets:
                raise ValueError("Shared wording changed")
            hits[k].append(offsets[0])
        for k in keys:
            *_, n, j, count, i = hits[k]
            overlaps = sum(min(i+n, hits[q][6]+hits[q][3]) - max(i, hits[q][6]) >= 10 for q in keys)
            if sum((hits[q][6], hits[q][3]) == (i, n) for q in keys) != count:
                raise ValueError("Inconsistent span count")
            hits[k].append(overlaps)
    return encode(dict(units=units, verses=[verses[v][:4] for v in selected],
                       eds=source["editions"], hits=hits))


def release(dist):
    record = pin("concordance-pin")
    key = record["accepted"]
    if key in record["withdrawn"]:
        return ""
    data = project(dist, record)
    if digest(data) != record["index"]:
        raise ValueError("Unapproved concordance projection")
    (dist / ("concordance-" + digest(data) + ".json")).write_bytes(data)
    return f'<meta name="concordance-release" content="{digest(data)}">'
