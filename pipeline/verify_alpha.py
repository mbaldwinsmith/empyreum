"""Run against the actual staged Pages upload after packaging."""

import json

from empyreum.alpha import GAP, PINS, ROOT, digest, encode
from empyreum.bundle import Bundle
from empyreum.guide import compile_guide
from empyreum.publication import thread_data
from empyreum.registry import load_registry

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
    assert {p.name for p in DIST.iterdir()} == {
        "assets",
        "index.html",
        "scripture",
        "words",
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
