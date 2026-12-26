"""Check every ordered comparison in the staged release against the actual chapter files.

Serve web/dist on port 4392. Run from the project root after packaging.
"""

import argparse
import json
from collections import defaultdict
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

root = Path("web/dist")
site = (root / "index.html").read_text()


def data(key):
    return json.loads(site.split('id="' + key + '">')[1].split("</script>")[0])


source = data("scripture")
guide = data("guide")
base = "http://127.0.0.1:4392/empyreum/"
info = {}
locations = {}
for i, item in enumerate(source):
    key = item["source"]["id"][8:]
    info[key] = i
    snapshot = item["source"]["snapshot"]
    folder = root / "scripture" / snapshot[9:]
    n = 0
    for code, title, _, chs in json.load(open(folder / "index.json")):
        for label, verses, _ in chs:
            n += 1
            href = (
                base
                + "#v1/edition:"
                + key
                + "/"
                + snapshot
                + "/c/segment:"
                + verses[0][0]
            )
            locations[key, code, label] = (
                href,
                title + " " + label,
                verses,
                folder / (str(n) + ".json"),
            )


def read(cell):
    key, b, c, vs = cell
    url, title, labels, file = locations[key, b, c]
    lines = dict(zip([v[1] for v in labels], json.load(open(file))))
    return title + ":" + vs[0] + ("–" + vs[-1] if len(vs) > 1 else ""), [
        " ".join(lines[v].split()) for v in vs
    ]


routes = defaultdict(dict)
for row in guide["rows"]:
    for cell in row["cells"]:
        left, txt = read(cell)
        for target in row["cells"]:
            if target[0] == cell[0]:
                continue
            right, body = read(target)
            routes[(*cell[:3], target[0])][left] = (
                right,
                " ".join(txt),
                " ".join(body),
            )
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--chromium")
args = parser.parse_args()
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium)
    page = browser.new_page(
        viewport=dict(width=1250, height=850), reduced_motion="reduce"
    )
    page.set_default_timeout(6000)
    at = page.locator
    req = []
    page.on("request", lambda r: req.append(r.url))
    total = 0
    for (key, b, c, dest), expected in sorted(routes.items()):
        url, name, _, _ = locations[key, b, c]
        if page.url != url:
            page.goto(url)
        expect(at("#position")).to_have_text(name)
        at("#compare").click()
        at(".pairControls select").select_option(str(info[dest]))
        expect(at(".pairEvidence")).to_have_count(len(expected))
        actual = at(".pair").evaluate_all(
            """rows=>rows.filter(r=>r.querySelector('.pairEvidence')).map(r=>Array.from(r.children).slice(0,2).map(d=>[d.querySelector('button').innerText,[...d.querySelectorAll('p')].map(p=>p.lastChild.textContent).join(' ').replace(/\\s+/g,' ').trim()]))"""
        )
        results = {left: (right, a, z) for (left, a), (right, z) in actual}
        assert results == expected, (name, dest, list(set(expected) - set(results))[:3])
        total += len(expected)
        page.keyboard.press("Escape")
    assert total > 0
    assert not any("search.json" in u for u in req)
    print(
        len(routes),
        "chapter comparisons",
        total,
        "directed group checks with full text",
    )
    # A blocked index must leave no stale comparison. Retrying should recover.
    page.goto(locations["engDRA", "PSA", "50"][0])
    page.reload()
    expect(at("#position")).to_have_text("Psalms 50")
    page.route("**/scripture/834*/index.json", lambda route: route.abort())
    at("#compare").click()
    expect(at(".comparison [role=status]")).to_contain_text("unavailable offline")
    expect(at(".pair")).to_have_count(0)
    page.unroute("**/scripture/834*/index.json")
    at(".comparison [role=status] button").click()
    expect(at(".pair")).to_have_count(21)
    print("failed index and retry passed")
    browser.close()
