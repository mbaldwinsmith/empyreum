"""Run against the actual staged Pages upload after packaging."""

import json

from empyreum.alpha import GAP, PINS, ROOT, digest, encode
from empyreum.bundle import Bundle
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
    assert {p.name for p in DIST.iterdir()} == {"assets", "index.html", "scripture"}
    root = DIST / "scripture"
    assert {p.name for p in root.iterdir()} == {
        pin["batch"]["snapshot"].split(":")[1] for pin in pins.values()
    }
    for (key, pin), item in zip(pins.items(), items, strict=True):
        batch = pin["batch"]
        folder = root / batch["snapshot"].split(":")[1]
        page = (folder / "read.html").read_bytes()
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
                assert (
                    json.loads(chapter) == phrases[n - 1] == [v.text for v in c.verses]
                )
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
