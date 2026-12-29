"""E08. Project two subsets of a packaged release in a temporary, loopback-only site."""

import hashlib
import json
import os
import re
import shutil
import sys
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from core_reader import find, share_print
from playwright.sync_api import expect, sync_playwright


def project(site, dest, second):
    shutil.copytree(site / "assets", dest / "assets")
    html = (site / "index.html").read_text()
    scripts = re.compile(
        r'<script type="application/json" id="([^"]+)">(.*?)</script>', re.DOTALL
    )
    data = {name: json.loads(raw) for name, raw in scripts.findall(html)}
    guide = data["guide"]
    records = data["cosmos-connections"]
    editions = data["scripture"]
    keep = {"GEN", "JHN"}
    keep.update(
        {"EXO", "PSA", "NEH", "EZR", "1CO", "2MA", "DEU"} if second else {"DAN", "DAG"}
    )
    for edition in editions:
        folder = Path("scripture") / edition["source"]["snapshot"].split(":")[1]
        target = dest / folder
        target.mkdir(parents=True)
        index = json.loads((site / folder / "index.json").read_bytes())
        books, chapters = [], []
        n = 0
        for book in index:
            if book[0] in keep:
                books.append(book)
            for row in book[3]:
                n += 1
                if book[0] not in keep:
                    continue
                raw = (site / folder / f"{n}.json").read_bytes()
                assert hashlib.sha256(raw).hexdigest() == row[2]
                chapters.append(json.loads(raw))
                (target / f"{len(chapters)}.json").write_bytes(raw)
        for key, obj in [("index", books), ("search", chapters)]:
            raw = json.dumps(obj, ensure_ascii=False).encode()
            (target / (key + ".json")).write_bytes(raw)
            edition[key] = hashlib.sha256(raw).hexdigest()
        edition.update(contents=[b[:2] for b in books], count=len(books), references=[])
        if second:
            edition["parallels"] = []
    guide["trails"] = [guide["trails"][int(second)]]
    cards = guide["trails"][0]["cards"]
    layers = guide["layers"]
    layers["cards"] = {k["id"]: layers["cards"][k["id"]] for k in cards}
    layers["searches"], layers["hits"] = [], {}
    guide["rows"] = [
        r for r in guide["rows"] if all(cell[1] in keep for cell in r["cells"])
    ]
    for profiles in guide["catalogues"].values():
        for key, rows in profiles.items():
            profiles[key] = [r for r in rows if set(r["sources"]) & keep]
    code = "M3" if second else "R1"
    item = next(r for r in records["items"] if r.get("code") == code)
    item["see"] = []
    records["items"] = [item]
    # Omit independent optional indexes. Never publish these partial editions.
    html = re.sub(r'<meta name="[^"]+-release"[^>]*>', "", html)

    def inject(m):
        key = m[1]
        if key not in {"scripture", "guide", "cosmos-connections"}:
            return ""
        return m[0].replace(m[2], json.dumps(data[key]).replace("<", r"\u003c"))

    (dest / "index.html").write_text(scripts.sub(inject, html))
    return item, cards[0]


def check(browser, url, item, card, second):
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(7000)
    page.goto(url)
    at = page.locator
    titles = at("#stars option").all_text_contents()
    assert ("Daniel" in titles) != second and ("Exodus" in titles) == second, titles
    at("#layer").select_option("tradition")
    at("#stars").select_option(card["id"])
    at("#readStar").click()
    label = next(v for v, _ in card["refs"] if v.startswith("WEB"))
    at("#panelBody").get_by_text(label, exact=True).first.click()
    expect(at("#reading")).to_be_visible()
    page.goto(url)
    at("#layer").select_option("connections")
    expect(at("#stars option")).to_have_count(1)
    expect(at("#stars")).to_have_value(item["id"])
    expect(at("#space")).to_be_visible()
    at("#readStar").click()
    expect(at("#panelBody")).to_contain_text(item["citation"])
    passage = item["passages"][0][0]
    at("#panelBody").get_by_text(passage, exact=True).first.click()
    expect(at("#position")).to_have_text(passage)
    find(page, "Genesis 1:1")
    find(page, passage)
    at("#refs").click()
    expect(at("#panelBody")).to_contain_text(item["title"])
    page.keyboard.press("Escape")
    share_print(browser, page, item["title"])
    assert not errors, errors
    print(card["title"], item["title"], "passed")
    page.close()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as root, sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM"), args=["--disable-webgl"]
        )
        handler = partial(SimpleHTTPRequestHandler, directory=root)
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                for i in (0, 1):
                    item, card = project(
                        Path(sys.argv[1]), Path(root) / str(i), bool(i)
                    )
                    check(
                        browser,
                        f"http://127.0.0.1:{server.server_port}/{i}/",
                        item,
                        card,
                        bool(i),
                    )
            finally:
                server.shutdown()
        browser.close()
