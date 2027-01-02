"""Run against the actual staged Pages upload after packaging."""

import json

from empyreum import listening
from empyreum.alpha import GAP, PINS, ROOT, digest, encode
from empyreum.bundle import Bundle
from empyreum.guide import compile_guide
from empyreum.publication import thread_data
from empyreum.registry import load_registry
from empyreum.word_notes import approved

DIST = ROOT / "web/dist"


def attached(page, name):
    marker = f'<script type="application/json" id="{name}">'
    assert page.count(marker) == 1
    return json.loads(page.split(marker)[1].split("</script>")[0])


def test_publication():
    pins = json.loads((PINS / "release.json").read_bytes())
    registry = load_registry(ROOT / "sources/editions.json")
    site = (DIST / "index.html").read_text(encoding="utf-8")
    items = attached(site, "scripture")
    concord = json.loads((ROOT / "web/src/concordance-pin.json").read_bytes())
    active = concord["accepted"] not in concord["withdrawn"]
    extra = {"concordance-" + concord["index"] + ".json"} if active else set()
    printed = json.loads((ROOT / "web/src/printed-pin.json").read_bytes())
    if active and printed["accepted"] not in printed["withdrawn"]:
        extra.add("printed-" + printed["index"] + ".json")
    assert {p.name for p in DIST.iterdir()} == extra | {
        "assets",
        "explore", "robots.txt", "sitemap.xml",
        "offline",
        "index.html",
        "scripture",
        "words",
        "network",
        "history",
        "voices",
        "incarnation-" + digest((PINS / "incarnation.json").read_bytes()) + ".json",
        "early-" + digest((PINS / "early.json").read_bytes()) + ".json",
        "reception-"
        + json.loads((PINS / "reception-release.json").read_bytes())["accepted"]
        + ".json",
    }
    root = DIST / "scripture"
    assert {p.name for p in root.iterdir()} == {
        pin["batch"]["snapshot"].split(":")[1] for pin in pins.values()
    }
    for (key, pin), item in zip(pins.items(), items, strict=True):
        batch = pin["batch"]
        folder = root / batch["snapshot"].split(":")[1]
        page = (folder / "read.html").read_bytes()
        assert b'id="threads"' not in page
        assert len(page) == item["bytes"]
        [e] = Bundle.model_validate(attached(page.decode(), "local-readings")).editions
        assert digest(encode(e.model_dump())) == batch["sha256"]
        assert e.source.credit == registry[key].credit
        assert item["terms"] == registry[key].terms
        assert e.notice == pin["notice"]
        assert e.source.snapshot == batch["snapshot"]
        assert e.source.id == "edition:" + key
        assert e.model_dump(exclude={"books"}).items() <= item.items()
        assert len(e.books) == batch["books"] == item["count"]
        index, search = [
            (folder / f"{name}.json").read_bytes() for name in ("index", "search")
        ]
        assert digest(index) == item["index"] and digest(search) == item["search"]
        assert item["contents"] == [row[:2] for row in json.loads(index)]
        phrases = json.loads(search)
        n = addresses = running = 0
        for b, (code, name, aliases, rows) in zip(
            e.books, json.loads(index), strict=True
        ):
            assert (b.code, b.name, b.aliases) == (code, name, aliases)
            for c, (label, labels, sha) in zip(b.chapters, rows, strict=True):
                n += 1
                chapter = (folder / f"{n}.json").read_bytes()
                assert digest(chapter) == sha and label == c.label
                assert json.loads(chapter) == [v.text for v in c.verses]
                assert phrases[n - 1] == [
                    v.text if v.kind == "text" else "" for v in c.verses
                ]
                for v, (sid, num, note) in zip(c.verses, labels, strict=True):
                    assert v.id == "segment:" + sid and num == v.label
                    assert note == int(v.kind == "publisher-note")
                    addresses += 1
                    if note:
                        assert v.text == GAP
                    else:
                        running += 1
        assert n == len(phrases) == batch["chapters"]
        assert (addresses, running) == (batch["addresses"], batch["text"])
        assert {p.name for p in folder.iterdir()} == {
            "read.html",
            "index.json",
            "search.json",
            *(f"{i + 1}.json" for i in range(n)),
        }
        print(key, n, "chapters,", running, "texts,", addresses - running, "gaps")


def test_word_notes():
    page = (DIST / "index.html").read_text()
    packet = attached(page, "wordNotes")
    assert packet == approved(DIST, page)
    assert len(packet["notes"]) == 13
    assert len({(n["edition"], n["group"], n["title"]) for n in packet["notes"]}) == 9


def test_word_release():
    pins = json.loads((PINS / "words.json").read_bytes())
    site = (DIST / "index.html").read_text(encoding="utf8")
    root = DIST / "words"
    data = (root / "index.json").read_bytes()
    assert digest(data) == pins["manifest"]
    assert f'name="word-release" content="{pins["manifest"]}"' in site
    assert {p.name for p in root.iterdir()} == {"index.json", *pins["editions"]}
    info = json.loads(data)
    assert info["version"] == 1
    assert len(info["links"]) == 1
    expected = {w["id"] for end in info["links"][0]["ends"] for w in end}
    sources = json.loads((ROOT / "sources/languages.json").read_bytes())["sources"]
    for source, pack in zip(sources, info["editions"], strict=True):
        assert pack["source"] == source
        folder = root / source["id"]
        names = set()
        count = 0
        addresses = 0
        for i, book in enumerate(pack["books"]):
            name = f"b{i}.json"
            raw = (folder / name).read_bytes()
            names.add(name)
            assert digest(raw) == book["sha"]
            lines = json.loads(raw)
            assert len(lines) == len(book["labels"])
            addresses += len(lines)
            for line in lines:
                for w in line:
                    if isinstance(w, list):
                        count += 1
                        expected.discard(w[0])
        assert [len(pack["books"]), addresses, count] == pins["editions"][source["id"]][
            "coverage"
        ]
        exact = 0
        assert len(pack["shards"]) == 64
        for i, sha in enumerate(pack["shards"]):
            name = f"s{i}.json"
            names.add(name)
            raw = (folder / name).read_bytes()
            assert digest(raw) == sha
            exact += sum(
                len(hits)
                for k, hits in json.loads(raw).items()
                if k.startswith("exact:")
            )
        assert count == exact
        assert {p.name for p in folder.iterdir()} == names
        print(source["id"], count, "words checked")
    assert not expected


def test_public_connections():
    items = attached((DIST / "index.html").read_text(encoding="utf8"), "scripture")
    projection = {"version": 1, "tags": {}, "parallels": {}}
    approved = json.loads((PINS / "connections.json").read_bytes())
    editions = []
    endpoints = set()
    groups = []
    for item in items:
        source = item["source"]["id"]
        folder = DIST / "scripture" / item["source"]["snapshot"].split(":")[1]
        ids = {
            "segment:" + v[0]
            for b in json.loads((folder / "index.json").read_bytes())
            for ch in b[3]
            for v in ch[1]
            if not v[2]
        }
        private_copy = (folder / "read.html").read_text(encoding="utf8")
        assert 'id="guide"' not in private_copy
        editions.extend(
            Bundle.model_validate(attached(private_copy, "local-readings")).editions
        )
        endpoints.update(ids)
        for point in item["references"]:
            assert (
                point["edition"] == source
                and point["note"] == ""
                and point["method"] == "tag"
            )
            assert point["origin"] in ids and set(point["targets"]) <= ids
            projection["tags"].setdefault(source, []).append(
                [point["origin"], point["targets"], point["printed"]]
            )
        if not groups:
            groups = item["parallels"]
        assert groups == item["parallels"]
        for group in groups:
            assert sum(s == source and sid in ids for s, sid, *_ in group) == 1
    mappings = json.loads((ROOT / "sources/proposals.json").read_bytes())["mappings"]
    for group in groups:
        (key,) = {row["passage"] for row in mappings if row["evidence"] == group[0][3]}
        projection["parallels"][key] = group
    assert digest(encode(projection)) == approved["sha256"]
    site = (DIST / "index.html").read_text(encoding="utf8")
    assert attached(site, "threads") == thread_data(PINS, endpoints, items)
    combined = Bundle(format="empyreum.readings.v1", editions=editions)
    assert attached(site, "guide") == compile_guide(PINS, combined, projection)


def test_source_network():
    """Re-read the original rows independently and verify both ends of every shard."""
    import zipfile
    from collections import Counter

    site = (DIST / "index.html").read_text(encoding="utf8")
    net = attached(site, "network")
    pins = json.loads((PINS / "network.json").read_bytes())
    assert net["version"] == 3 and digest(encode(net)) == pins["sha256"]
    assert net["report"] == pins["report"]
    books = net["books"]
    native = {}
    for item in attached(site, "scripture"):
        snapshot = item["source"]["snapshot"]
        path = DIST / "scripture" / snapshot.split(":")[1]
        assert b'id="network"' not in (path / "read.html").read_bytes()
        native[snapshot] = {
            (code, int(ch)): labels
            for code, _, _, chapters in json.loads((path / "index.json").read_bytes())
            for ch, labels, _ in chapters
            if ch.isdecimal()
        }
    assert set(native) == set(net["snapshots"])
    root = DIST / "network"
    assert len(net["hashes"]) == len(books) == 66
    assert {p.name for p in root.iterdir()} == {h + ".json" for h in net["hashes"]}
    archive = ROOT / "dev/import-kit/open.zip"
    assert digest(archive.read_bytes()) == net["source"]["sha256"]
    with zipfile.ZipFile(archive) as z:
        original = z.read("cross_references.txt").decode().splitlines()
    limits = Counter()
    for raw in original[1:]:
        origin, target, _ = raw.split("\t")
        for loc in [origin, *target.split("-")]:
            code, ch, v = loc.split(".")
            limits[code, int(ch)] = max(int(v), limits[code, int(ch)])
    moves = {}
    for snapshot, runs in zip(net["snapshots"], net["moves"], strict=True):
        table = moves[snapshot] = {}
        for index, h, lo, hi, k, start in runs:
            assert 0 < lo <= hi and 0 < start
            for v in range(lo, hi + 1):
                assert (index, h, v) not in table
                table[index, h, v] = k, start + v - lo
    copies, pairs, eligible = {}, Counter(), Counter()
    matched = 0
    observed = {}
    for book, sha in enumerate(net["hashes"]):
        data = (root / (sha + ".json")).read_bytes()
        assert digest(data) == sha
        prior = 1
        for row in json.loads(data):
            line, votes, bits, a, c, v, b, d, w, e, u = row
            assert line >= prior and book in (a, b) and 0 < bits < 8
            prior = line
            if a != b:
                key = line, b
                if key in copies:
                    assert copies.pop(key) == row
                else:
                    copies[key] = row
            if book != a:
                continue
            pairs[a, b] += 1
            start = f"{books[a][0]}.{c}.{v}"
            target = f"{books[b][0]}.{d}.{w}"
            if (d, w) != (e, u):
                target += f"-{books[b][0]}.{e}.{u}"
            halves = net["spans"].get(str(line))
            if halves:
                first, second = halves
                assert first[:6] == second[:6] and first[6] + 1 == second[6]
                assert (
                    first[7] == first[9]
                    and first[10] == limits[books[first[6]][0], first[7]]
                )
                assert (books[first[6]][0], first[7] + 1) not in limits
                assert second[7:10] == [1, 1, 1]
                target = f"{books[first[6]][0]}.{first[7]}.{first[8]}-{books[second[6]][0]}.{second[9]}.{second[10]}"
                observed.setdefault(str(line), []).append(row)
            assert original[line - 1] == f"{start}\t{target}\t{votes}"
            count = not halves or row == halves[0]
            matched += count
            for bit, snapshot in enumerate(net["snapshots"]):
                if bits & (1 << bit):
                    eligible[snapshot] += count
                    lookup = native[snapshot]
                    table = moves[snapshot]
                    ch, verse = table.get((a, c, v), (c, v))
                    assert lookup[books[a][1], ch][verse - 1][1:] == [str(verse), 0]
                    assert d <= e
                    prev = None
                    for chapter in range(d, e + 1):
                        lo = w if chapter == d else 1
                        hi = u if chapter == e else limits[books[b][0], chapter]
                        assert lo <= hi
                        for i in range(lo, hi + 1):
                            h, j = table.get((b, chapter, i), (chapter, i))
                            labels = lookup[books[b][1], h]
                            assert labels[j - 1][1:] == [str(j), 0]
                            if prev:
                                if halves and books[b][0] == "3John" and i == 15:
                                    assert (h, j) == (1, 14) and prev == (2, 1)
                                else:
                                    assert (h, j) == prev
                            prev = (h, j + 1) if j < len(labels) else (h + 1, 1)
    assert not copies and net["pairs"] == [
        [a, b, n] for (a, b), n in sorted(pairs.items())
    ]
    assert observed == net["spans"] and len(observed) == net["crossBook"] == 18
    assert sum(pairs.values()) - net["crossBook"] == len(original) - 1 == 344799
    assert matched == net["matched"] == pins["matched"] == 344799
    assert matched - 145732 == net["recovered"] == pins["recovered"] == 199067
    config = json.loads((ROOT / "sources/numbering.json").read_bytes())
    for key, record in config["editions"].items():
        assert eligible[record["snapshot"]] == pins["report"][key]["candidate"]
        assert sum(pins["report"][key].values()) == len(original) - 1
    print(matched, "readable source rows,", len(pairs), "directed book groups")


def test_moved_readings_and_publisher_coverage():
    site = (DIST / "index.html").read_text(encoding="utf8")
    net = attached(site, "network")
    editions = {i["source"]["id"]: i for i in attached(site, "scripture")}
    pub = net["publisher"]
    web = editions["edition:eng-webbe"]
    assert web["source"]["snapshot"] == pub["snapshot"]
    refs = web["references"] + pub["extra"]
    path = DIST / "scripture" / pub["snapshot"].split(":")[1] / "index.json"
    lookup = {
        "segment:" + sid: (b, h, v)
        for b, _, _, chapters in json.loads(path.read_bytes())
        for h, vs, _ in chapters
        for sid, v, note in vs
        if not note
    }
    dc = set()
    assert len(pub["pairs"]) == 153
    assert len(pub["extra"]) == 23
    for a, b, i in pub["pairs"]:
        ref = refs[i]
        start = lookup[ref["origin"]]
        assert start[0] == a
        for end in ref["targets"]:
            assert lookup[end][0] == b
            dc.add((start, lookup[end]))
    assert len(dc) == 165
    assert (("2MA", "7", "6"), ("DEU", "32", "36")) in dc
    assert (("TOB", "1", "2"), ("2KI", "17", "23")) in dc
    assert all(
        not t["note"] and t["method"] in {"inherited", "list", "printed"}
        for t in pub["extra"]
    )
    by_code = {b: i for i, (_, b) in enumerate(net["books"])}
    for key in ["edition:engDRA", "edition:eng-Brenton"]:
        bit = net["snapshots"].index(editions[key]["source"]["snapshot"])
        ps = by_code["PSA"]
        moves = {
            (h, v): (c, w + v - lo)
            for b, h, lo, hi, c, w in net["moves"][bit]
            if b == ps
            for v in range(lo, hi + 1)
        }
        assert moves[51, 1] == (50, 3)
        assert moves[23, 1] == (22, 1)
        assert moves[78, 24] == (77, 24)
        assert moves[114, 8] == (113, 8)
        assert moves[115, 3] == (113, 11)
        assert (115, 1) not in moves
        assert (115, 2) not in moves
        assert moves[68, 31] == (67, 32)


def test_figure_and_wording_layers():
    import re

    site = (DIST / "index.html").read_text(encoding="utf8")
    layers = attached(site, "guide")["layers"]
    assert [row[1:3] for row in layers["searches"] if row[0] == layers["centre"]] == [
        ["revelation", "The Son · Jesus Christ"]
    ]
    assert (
        digest(encode(layers))
        == json.loads((PINS / "guide-release.json").read_bytes())["layers"]
    )
    texts = {}
    for i, item in enumerate(attached(site, "scripture")):
        page = (
            DIST / "scripture" / item["source"]["snapshot"].split(":")[1] / "read.html"
        )
        [e] = Bundle.model_validate(
            attached(page.read_text(), "local-readings")
        ).editions
        for b in e.books:
            for c in b.chapters:
                for v in c.verses:
                    if v.kind == "text":
                        texts[i, v.id] = (f"{b.name} {c.label}:{v.label}", v.text)
    seen = {}
    for key, _, _, clauses in layers["searches"]:
        seen[key] = set()
        for i, sid, label, clause in layers["hits"][key]:
            name, text = texts[i, sid]
            assert name == label
            for term in clauses[clause]:
                assert re.search(r"(?<!\w)" + re.escape(term) + r"(?!\w)", text)
            assert (i, label) not in seen[key]
            seen[key].add((i, label))
    for i in (0, 2):
        for k in ("father", "son", "spirit"):
            assert (i, "Matthew 28:19") in seen[k]
        assert (i, "Acts 1:14") in seen["mary"]
        assert (i, "John 20:1") in seen["magdalene"] - seen["mary"]
        assert (i, "Matthew 27:56") not in seen["james-z"]
    assert {(2, "3 Maccabees 6:6"), (2, "Daniel (Greek) 3:50")} <= seen["furnace"]
    assert {(2, "4 Maccabees 18:17"), (2, "Ezekiel 37:3")} <= seen["bones"]


def test_reception_metadata_only():
    approval = json.loads((PINS / "reception-release.json").read_bytes())
    sha = approval["accepted"]
    assert sha and sha not in approval["withdrawn"]
    raw = (DIST / f"reception-{sha}.json").read_bytes()
    assert digest(raw) == sha
    data = json.loads(raw)
    assert set(data) == {
        "authors",
        "works",
        "groups",
        "version",
        "links",
        "register",
        "index",
        "edition",
        "editionName",
        "snapshot",
    }
    assert (
        len(data["groups"]) == 18656
        and len(data["authors"]) == 349
        and len(data["links"]) == 38
    )
    rows = [entry for group in data["groups"] for entry in group[5]]
    assert len(rows) == len({entry[0] for entry in rows}) == 68240
    assert sum(not data["works"][w] for _, _, w in rows) == 642
    assert sum(len(g[5]) for g in data["groups"] if not g[4]) == 117
    assert all(link[3].startswith("https://") for link in data["links"])
    assert b'"quotation":' not in raw
    assert b"CC BY" in raw or b"creativecommons.org/licenses/by/4.0/" in raw
    assert (
        f'name="reception-release" content="{sha}"' in (DIST / "index.html").read_text()
    )
    site = (DIST / "index.html").read_bytes()
    assert b'id="reception-data"' not in site
    assert b"Empyreum-Sources.html" not in site
    for path in (DIST / "assets").iterdir():
        # The loader may know a digest. No dictionary, label list or external
        # catalogue payload belongs in the initial reader bundle.
        assert b"www.sermonindex.net/commentary/ecf/JHN/1/" not in path.read_bytes()
        assert b'"authors":["Jerome","Augustine of Hippo"' not in path.read_bytes()


def test_history_projection():
    """Reassemble all public text shards and compare with the reviewed projection."""
    root = DIST / "history"
    record = json.loads((PINS / "history-release.json").read_bytes())
    pin = json.loads((ROOT / "web/src/history-pin.json").read_bytes())
    assert (
        pin["sha256"]
        == record["accepted"]
        == "ae7f221f7f151404a3a1d2f0f4aacbafa6195179dfe39c02ef22ce4ab8b18c73"
    )
    assert pin["sha256"] not in record["withdrawn"]
    index = pin["directory"]
    page = (DIST / "index.html").read_text()
    assert f'name="history-release" content="{index}"' in page
    assert 'id="history-data"' not in page
    directory = root / f"index-{index}.json"
    bulk = root / f"collection-{pin['sha256']}.json"
    assert digest(bulk.read_bytes()) == record["accepted"]
    assert digest(directory.read_bytes()) == index
    data = json.loads(directory.read_bytes())
    assert len(data["exceptions"]) == 46
    assert len(data["units"]) == 1027
    assert len([p for p in data["periods"] if p["kind"] == "event"]) == 7
    files = {directory, bulk}
    refs = []
    index_rows = json.loads(
        (
            DIST / "scripture" / data["snapshot"].split(":")[1] / "index.json"
        ).read_bytes()
    )
    addresses = {
        "segment:" + sid: f"{book} {c}:{v}"
        for book, _, _, chapters in index_rows
        for c, verses, _ in chapters
        for sid, v, note in verses
        if not note
    }
    for u in data["units"]:
        assert not u["paragraphs"]
        key = u.pop("body")
        path = root / (key + ".json")
        files.add(path)
        body = path.read_bytes()
        assert digest(body) == key
        u["paragraphs"] = json.loads(body)
        assert u["paragraphs"]
        if u["ref"]:
            assert not u["conflict"]
            ref = u["ref"]
            assert addresses[ref["sid"]] == ref["label"]
            assert u["paragraphs"][0].startswith(ref["printed"])
            refs.append(ref["sid"])
    assert len(refs) == 528 and len(set(refs)) == 479
    assert len([u for u in data["units"] if u["conflict"]]) == 8
    assert files == set(root.iterdir())
    assert data == json.loads(bulk.read_bytes())


def test_private_supplement_excluded():
    """Keep the private wrapper and comparison notes outside the release."""
    pin = json.loads((ROOT / "web/src/early-pin.json").read_bytes())["sha256"]
    raw = (DIST / f"early-{pin}.json").read_bytes()
    assert digest(raw) == pin
    data = json.loads(raw)
    assert len(data["texts"]) == 18
    assert all("scores" not in t and t["links"] and t["lines"] for t in data["texts"])
    services = [s for use in data["calendar"] for s in use["services"]]
    assert len(services) == 5
    assert all("readings" not in s and s["passages"] for s in services)
    assert not list(DIST.rglob("*Review.html"))
    assert not list(DIST.rglob("supplement.json"))
    for path in [DIST / "index.html", *(DIST / "assets").glob("*.js")]:
        raw = path.read_bytes()
        # Allow only the three published Nativity Eve evidence links.
        # Count every occurrence, including duplicates outside the catalogue.
        prefix = "www.oca.org/readings/daily/2026/"
        expected = set()
        if path == DIST / "index.html":
            records = attached(raw.decode("utf8"), "cosmos-connections")["items"]
            expected = {
                ("connection/025685ffcd5c685e", "7"),
                ("connection/df0c61912a6a6a08", "1"),
                ("connection/df0c61912a6a6a08", "3"),
            }
            assert {(r["id"], url) for r in records if r.get("figure") == "mary"
                    for _, url in r["sources"] if prefix in url} == {
                (key, f"https://{prefix}12/24/{part}") for key, part in expected
            }
        assert raw.count(prefix.encode()) == len(expected)
        assert b"122526-Day.cfm" not in raw
        assert b"Ignatius of Antioch/Epistle to the Magnesians.html" not in raw


def test_offline_library():
    home = DIST / "offline"
    audio, journey = listening.approved(DIST)
    path = journey["key"] + ".html"
    assert (home / path).read_bytes() == audio
    assert {f.name for f in home.iterdir()} - {"song.pack", "versions.json", path} == {
        "index.html", "worker.js", "app.webmanifest", "empyreum-192.png", "empyreum-512.png"
    }
    manifest = json.loads((home / "app.webmanifest").read_bytes())
    assert manifest["start_url"] == manifest["scope"] == "./"
    assert any(i.get("purpose") == "maskable" and i["sizes"] == "512x512" for i in manifest["icons"])
    for icon in manifest["icons"]:
        image = (home / icon["src"]).read_bytes()
        assert image.startswith(b"\x89PNG")
        assert image == (ROOT / "pipeline/empyreum/offline" / icon["src"]).read_bytes()
        assert icon["sizes"] == "x".join(str(int.from_bytes(image[i:i+4], "big")) for i in (16, 20))
    html = (home / "index.html").read_text(encoding="utf-8")
    items = json.loads(html.rsplit("start(", 1)[1].split(")\n</script>", 1)[0])
    worker = (home / "worker.js").read_text(encoding="utf-8")
    assert json.loads(worker.split("const shell=", 1)[1].split("\nconst base=", 1)[0]) == html
    pins = json.loads((PINS / "release.json").read_bytes())
    versions = json.loads((home / "versions.json").read_bytes())
    assert versions == {"version": 1, "packs": {p["key"]:p["sha"] for p in items}}
    assert items[0] == journey
    assert sum(bool(p.get("listening")) for p in items) == 1
    trails = [p for p in items if p.get("trail") and not p.get("listening")]
    if trails:
        trail, = trails
        assert trail["sha"] == digest((home / "song.pack").read_bytes())
        assert trail["count"] == 3
    else:
        assert not (home / "song.pack").exists()
    items = [p for p in items if not p.get("trail")]
    assert [p["key"] for p in items] == list(pins)
    for item in items:
        pin = pins[item["key"]]
        page = (DIST / "scripture" / item["snapshot"] / "read.html").read_bytes()
        assert item["credit"] == pin["notice"]
        assert item["sha"] == digest(page)
        assert item["size"] == len(page)
        assert item["books"] == pin["batch"]["books"]
        assert item["chapters"] == pin["batch"]["chapters"]
        assert item["addresses"] == pin["batch"]["addresses"]
        assert item["text"] == pin["batch"]["text"]
        assert "snapshot:" + item["snapshot"] == pin["batch"]["snapshot"]


def check_collections(items):
    witnesses = json.loads((PINS / 'witnesses-29.json').read_bytes())['items']
    held = json.loads((PINS / 'decisions-29.json').read_bytes())['withdrawn']
    assert {r['revision'] for r in items if 'code' in r} == {
        r['revision'] for r in witnesses if r['revision'] not in held}
    items = [r for r in items if 'code' not in r]
    assert len(items) == len({r['revision'] for r in items}) == 341
    assert sum(len(r['passages']) for r in items) == 668
    paths = [r for r in items if 'collection' in r and not r.get('figure')]
    assert len(paths) == 251
    by_id = {r['id']: r for r in items}
    for code, count in [('E', 54), ('M', 22), ('A', 20), ('B', 20), ('T', 20),
                        ('W', 28), ('D', 26), ('R', 20), ('L', 21), ('H', 20)]:
        subset = [r for r in paths if r['title'].startswith(code)]
        assert sorted(r['title'].split()[0] for r in subset) == [
            f'{code}{i:02}' for i in range(1, count + 1)]
        root, = {r['collection'] for r in subset}
        for r in subset:
            assert r['id'] in by_id[root]['see'] and root in r['see']
            assert r['theme'] and r['citation'] and r['context'] and r['passages']
            assert r['source'].startswith('https://')
            assert not {'cue', 'check', 'decision', 'reviewer'} & r.keys()
    assert len({url for r in paths for _, url, _ in r['passages']}) == 324
    marian = [r for r in items if r.get('figure') == 'mary']
    assert len(marian) == 9
    ark, = [r for r in marian if r['title'] == 'Mary, the living Ark']
    children = [r for r in items if r.get('collection') == ark['id']]
    assert len(children) == 4
    assert {r['citation'].split(' · ')[0]: [p[0] for p in r['passages']] for r in children} == {
        'Jacob of Serugh': ['2 Samuel 6:14–16', 'Luke 1:39–45'],
        'Maximus of Turin': ['Exodus 25:16', 'Exodus 25:10–11', '1 Kings 8:9', '2 Samuel 6:14', 'John 1:14'],
        'Hesychius of Jerusalem': ['Psalm 132:8', 'Psalm 132:13–14', 'Luke 2:7', 'Isaiah 7:14'],
        'John of Damascus': ['1 Kings 8:1–6', '2 Chronicles 5:2–7', 'Joshua 3:14–17'],
    }
    for child in children:
        assert child in marian and child['kind'] == 'fathers' and [i for i in child['see'] if i not in child.get('routes', {})] == [ark['id']]
        assert child['theme'] == 'Mary and the Ark' and child['context']
        assert all(url.startswith('https://') for _, url in child['sources'])
    assert {r['passages'][0][0] for r in marian if r not in children} == {
        'Revelation 11:19', 'Revelation 12:1–6', 'Isaiah 7:14', 'Genesis 3:15', 'Micah 5:2–4'
    }
    assert all(r['citation'] and r['source'] and r['sources'] for r in marian)


def test_reviewed_cosmos():
    page = (DIST / 'index.html').read_text(encoding='utf8')
    records = attached(page, 'cosmos-connections')
    items = records['items']
    additions = json.loads((PINS / 'contemplative.json').read_bytes())['items']
    desert = json.loads((PINS / 'desert.json').read_bytes())
    extra = desert['items']
    assert len(extra) == 69 and items[-len(extra):] == extra
    earlier = items[:-len(extra)]
    assert earlier[-len(additions):] == [
        dict(row, **desert['links'].get(row['id'], {})) for row in additions]
    check_collections(earlier[:-len(additions)])
    assert sum(c.get('sky') == 'writer' for c in items) == 57
    assert sum(bool(c.get('pathway')) for c in items) == 27
    sayings = [r for r in items if r['group'] == 'Sayings of the Desert']
    assert len(sayings) == 48 and len({r['claim'] for r in sayings}) == 48
    assert sum(r['category'] == 'Direct citation' for r in sayings) == 7
    assert sum('originalPhrase' in r for r in sayings) == 23
    guides = {r['title']: r for r in items if r.get('sky') == 'writer'}
    assert len({r['byline'] for r in sayings}) == 16
    for r in sayings:
        assert r['speaker'] and r['source'].startswith('https://') and r['reflection']
        assert len(r['passages']) == 1 and r['id'] in guides[r['byline']]['see']
        assert any(t.get('pathway') and r['id'] in t['see'] for t in extra)
    cards = [c for c in additions if 'reflection' in c]
    assert len(cards) == 16 and all(c['source'].startswith('https://') for c in cards)
    by_id = {c['id']: c for c in items}
    shared = [(c, by_id[k]) for c in cards for k, role in c['routes'].items()
              if role == 'Shared passage']
    assert len(shared) == 30
    for card, other in shared:
        assert other['routes'][card['id']] == 'Shared passage'
        assert any(set(card['passages'][0][2]) & set(p[2]) for p in other['passages'])
    path = DIST / 'scripture' / records['snapshot'].split(':')[1]
    index = json.loads((path / 'index.json').read_bytes())
    ids = {'segment:' + v[0] for b in index for c in b[3] for v in c[1] if not v[2]}
    assert 'id="cosmos-connections"' not in (path / 'read.html').read_text()
    hp = json.loads((ROOT / 'web/src/history-pin.json').read_bytes())
    history = json.loads((DIST / 'history' / ('index-'+hp['directory']+'.json')).read_bytes())
    works = {u['digest'] for u in history['units']}
    works.update(r['revision'] for r in json.loads((PINS / 'voices.json').read_bytes())['units'])
    works.add(digest((PINS / 'incarnation.json').read_bytes()))
    works.update(t['links'][0]['digest'] for t in json.loads((PINS / 'early.json').read_bytes())['texts'])
    words = DIST / 'words'
    packs = json.loads((words / 'index.json').read_bytes())['editions']
    tokens = set()
    for item in items:
        assert not {'note', 'decision', 'excerpt', 'reviewer', 'limit'} & item.keys()
        if 'writing' in item:
            assert item['writing'] in works
        for label, route, members in item['passages']:
            assert members and set(members) <= ids
            head = ['#v1', records['edition'], records['snapshot']]
            tail = ['v', members[0]] if len(members) == 1 else ['r', members[0], members[-1]]
            assert route == '/'.join(head+tail)
        for edition, span in zip(item.get('editions', []), item['words'], strict=True):
            previous = None
            for label, link in span:
                _, stamp, name, chapter, token = link.split('/')
                pack, = [e for e in packs if e['stamp'] == stamp and e['source']['id'] == edition]
                i, = [i for i,b in enumerate(pack['books']) if b['name'] == name]
                body = json.loads((words / edition / f'b{i}.json').read_bytes())
                line = body[pack['books'][i]['labels'].index(chapter+':1')]
                seq = [w for w in line if isinstance(w,list)]
                pos, = [j for j,w in enumerate(seq) if w[0] == token]
                form, _, number = label.partition(' · ')
                assert seq[pos][1] == form and (not number or pos+1 == int(number))
                assert previous is None or pos == previous+1
                previous = pos
                tokens.add(token)
    assert len(tokens) == 12

def test_incarnation_and_following_the_word():
    page = (DIST / "index.html").read_text()
    book = json.loads((ROOT / "web/src/incarnation.json").read_bytes())
    stamp = book["sha256"]
    assert f'name="incarnation-release" content="{stamp}"' in page
    raw = (DIST / f"incarnation-{stamp}.json").read_bytes()
    assert digest(raw) == stamp
    sections = json.loads(raw)
    assert [p for p in sections if p.startswith("§")] == [f"§{i}" for i in range(1, 58)]
    assert len(set(book["sections"])) == 57
    assert all(p.startswith("https://ccel.org/") for p in book["sections"])
    assert sections[sections.index("§5")+1].startswith("For God has not only")
    assert sections[sections.index("§54")+3].startswith("3. For He was made man")
    assert sections[-1].endswith("Amen.")
    assert all("<sup" not in p and "<h2" not in p for p in sections)
    items = attached(page, "cosmos-connections")["items"]
    assert {r["section"] for r in items if r.get("writing") == stamp} == {1, 54}
    assert len({r["lemma"] for r in items if "lemma" in r}) == 6
    calendar = [r for r in items if "observance" in r]
    assert len(calendar) == 13
    assert all(r["passages"] and r["observance"]["date"].startswith("2027-") for r in calendar)
    assert sorted(r["claim"] for r in calendar if len(r["passages"]) > 1) == [
        "John 20:1–18 or Mark 16:1–8", "John 7:37–52, 8:12"
    ]

def test_approved_voices():
    pin = json.loads((ROOT / "web/src/voices-pin.json").read_bytes())
    raw = (PINS / "voices.json").read_bytes()
    assert digest(raw) == pin["accepted"] and pin["accepted"] not in pin["withdrawn"]
    approved = json.loads(raw)["units"]
    root = DIST / "voices"
    def load(stamp):
        body = (root / (stamp + ".json")).read_bytes()
        assert digest(body) == stamp
        return json.loads(body)
    index = load(pin["directory"])
    assert f'name="voices-release" content="{pin["directory"]}"' in (DIST / "index.html").read_text()
    bulk = load(index["bulk"])
    assert len(index["units"]) == len(bulk) == 851
    assert {p.name for p in root.iterdir()} == {
        k + ".json" for k in [*bulk, pin["directory"], index["bulk"]]
    }
    for row, unit in zip(approved, index["units"], strict=True):
        lines = load(unit["body"])
        assert lines == bulk[unit["body"]]
        assert digest("\n\n".join(lines).encode()) == row["digest"]
        assert unit["digest"] == row["revision"]
        assert unit["voice"]["flags"] == row["flags"]
        assert unit["voice"]["author"] == row["author"]
        assert not {"decision", "scope", "previous", "priorRevision"} & unit.keys()


def test_accepted_parallels():
    from empyreum import patristic_parallels as concordance
    pin = concordance.pin("concordance-pin")
    page = (DIST / "index.html").read_text()
    key = pin["index"]
    if pin["accepted"] in pin["withdrawn"]:
        assert "concordance-release" not in page
        assert not list(DIST.glob("concordance-*.json"))
        return
    assert f'name="concordance-release" content="{key}"' in page
    data = concordance.verified(DIST / f"concordance-{key}.json", key)
    assert set(data) == {"eds", "hits", "units", "verses"}
    assert len(data["hits"]) == len({tuple(h[:3]) for h in data["hits"]}) == 18711
    assert len(data["units"]) == len({u[2] for u in data["units"]}) == 1897
    assert len(data["verses"]) == 7439
    assert all(1 <= h[5] <= h[7] for h in data["hits"])
    assert sum(h[5] == 1 and h[7] > 1 for h in data["hits"]) == 3750


def test_printed_addresses():
    from empyreum.patristic_parallels import pin, verified
    printed, wording = pin("printed-pin"), pin("concordance-pin")
    page = (DIST / "index.html").read_text()
    if any(p["accepted"] in p["withdrawn"] for p in (printed, wording)):
        assert "printed-release" not in page and not list(DIST.glob("printed-*.json"))
        return
    key = printed["index"]
    assert f'name="printed-release" content="{key}"' in page
    data = verified(DIST / f"printed-{key}.json", key)
    assert set(data) == {"rows", "targets", "urls"}
    rows = data["rows"]
    assert len(rows) == 35458 and len(data["urls"]) == 1897
    assert len({(r[0],r[1],r[2],r[9]) for r in rows}) == len(rows)
    assert sum(bool(r[2]) for r in rows) == 30132
    assert sum(not r[6] for r in rows) == 96
    assert all(len(r) == 10 and ("No literal target" in r[5]) == (not r[6]) for r in rows)
    assert all(url.startswith("https://github.com/HistoricalChristianFaith/Writings-Database/blob/") for url in data["urls"])
    assert all(0 <= k < len(data["targets"]) for r in rows for k in r[6])
    assert all(0 <= k < 7439 for r in rows for k in r[7]+r[8])


def test_semantic_links():
    from empyreum.patristic_parallels import pin, writings
    config = pin("semantic-pin")
    page = (DIST / "index.html").read_text()
    if config["accepted"] in config["withdrawn"] or 'name="concordance-release"' not in page:
        assert 'id="semantic-links"' not in page
        return
    links = attached(page, "semantic-links")
    raw = (PINS / "semantic.json").read_bytes()
    assert digest(raw) == config["accepted"] and links == json.loads(raw)
    assert len(links) == 817
    lengths = {u[2]: len(lines) for u, lines in writings(DIST)}
    path = DIST / "scripture" / config["snapshot"][9:] / "read.html"
    edition, = attached(path.read_text(), "local-readings")["editions"]
    assert edition["source"]["id"] == config["edition"]
    chapters = [[v["id"] for v in c["verses"]] for b in edition["books"] for c in b["chapters"]]
    seen = set()
    routes = 0
    for unit, paragraph, label, ids, note, *other in links:
        assert 0 < paragraph <= lengths[unit] and note
        assert len(other) <= 1
        for title, segments in [(label, ids), *(other[0] if other else [])]:
            assert title and segments
            assert any(segments[0] in c and c[c.index(segments[0]):c.index(segments[0])+len(segments)] == segments for c in chapters)
            for segment in segments:
                key = (unit, paragraph, segment)
                assert key not in seen
                seen.add(key)
            routes += 1
    assert routes == 822


def test_observatory_routes():
    """Reject stale revisions, duplicated destinations and non-text route slots."""
    page = (DIST / "index.html").read_text(encoding="utf-8")
    network = attached(page, "network")
    routes = attached(page, "reading-routes")
    editions = attached(page, "scripture")
    assert set(routes) == {
        e["source"]["id"] + "/" + e["source"]["snapshot"] for e in editions
    }
    for key, runs in routes.items():
        folder = key.split("/snapshot:")[1]
        index = json.loads((DIST / "scripture" / folder / "index.json").read_bytes())
        native = {
            (code, chapter, label)
            for code, _, _, chapters in index
            for chapter, verses, _ in chapters
            for _, label, note in verses
            if not note
        }
        seen, projected = set(), set()
        for b, ch, first, last, chapter, start in runs:
            assert 0 <= b < len(network["books"]) and 0 < first <= last
            code = network["books"][b][1]
            for n in range(first, last + 1):
                source = (code, ch, n)
                target = (code, str(chapter), str(start + n - first))
                assert target in native and target not in seen and source not in projected
                seen.add(target)
                projected.add(source)
        assert seen
        print(key, len(seen), "unique reading locations")


def test_public_guides():
    from html import escape
    from xml.etree import ElementTree

    from empyreum.discovery_pages import BASE, WEB

    guides = json.loads((WEB / "src/discovery.v1.json").read_bytes())
    pages = [""] + [f'explore/{g["slug"]}/' for g in guides]
    site = (DIST / "index.html").read_text()
    assert len(set(pages)) == 8
    assert (DIST / "robots.txt").read_text().endswith(f"Sitemap: {BASE}sitemap.xml\n")
    tree = ElementTree.parse(DIST / "sitemap.xml")
    assert [n.text for n in tree.iterfind(".//{*}loc")] == [BASE + path for path in pages]
    assert {p.relative_to(DIST).as_posix() for p in (DIST / "explore").rglob("*") if p.is_file()} == {
        "explore/sky.png", "explore/guide.css", *(path+"index.html" for path in pages[1:])
    }
    for path in pages:
        page = (DIST / path / "index.html").read_text()
        assert '<meta name="robots" content="noindex">' not in page
        assert page.count(f'<link rel="canonical" href="{BASE}{path}">') == 1
        assert f'property="og:image" content="{BASE}explore/sky.png"' in page
        assert 'name="twitter:card" content="summary_large_image"' in page
    for item, path in zip(guides, pages[1:], strict=True):
        assert f'href="./{path}"' in site
        assert f'href="../../{escape(item["route"])}"' in (DIST / path / "index.html").read_text()
        if not item["route"].startswith("?"):
            assert (DIST / item["route"]).is_file()
    for copy in (DIST / "scripture").glob("*/read.html"):
        assert '<meta name="robots" content="noindex">' in copy.read_text()


def test_catena_excerpts():
    from empyreum.excerpts import release

    page = (DIST / "index.html").read_text(encoding="utf-8")
    data = attached(page, "catena-excerpts")
    assert len(data) == 1128
    assert release(PINS, DIST, page) in page
    assert all("proof" not in item and "state" not in item for item in data.values())
    assert sum("original" in item for item in data.values()) == 17
