"""Check an unpacked release or live URL against an independently trusted manifest."""

import hashlib
import json
import os
import sys
from pathlib import Path
from urllib.parse import urljoin

from core_reader import ROMAN, find
from red_hat import check_red_hat
from red_map import check_red_map
from observatory import check_observatory
from epiphany import check_epiphany
from living_trace import check_trace
from pilgrim import check_pilgrim
from cosmos_catena import check_cosmos_catena
from living_touch import check_touch
from playwright.sync_api import expect, sync_playwright


def check(browser, base, trusted):
    context = browser.new_context(service_workers="block")
    request = context.request

    def fetch(path):
        response = request.get(urljoin(base, path))
        assert response.ok, (path, response.status)
        return response.body()

    assert fetch("release/manifest.json") == trusted, "Unexpected manifest"
    release = json.loads(trusted)
    files = release["files"]
    for path in [
        "index.html",
        "release/ATTRIBUTIONS.md",
        "release/credits.json",
        "release/licences.json",
        "offline/index.html",
        "offline/versions.json",
        "offline/worker.js",
        "offline/song.pack",
        "offline/john-prologue.html",
    ]:
        data = fetch(path)
        assert hashlib.sha256(data).hexdigest() == files[path], path
        if path == "offline/versions.json":
            assert json.loads(data)["packs"] == release["offline"]
        if path == "offline/john-prologue.html":
            assert b"<audio" not in data and b"data:audio/" not in data
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base)
    page.locator("#readStar").click()
    find(page, "Benedicite", "Daniel 3:57–90")
    daniel = page.url
    assert "#v1/" in daniel
    page.goto(base + "?view=connections&id=connection%2F38d9c9a6fbf1775f")
    page.reload()
    panel = page.locator("#panelBody")
    expect(panel).to_contain_text("St Augustine of Hippo")
    expect(panel).to_contain_text("The Eucharist")
    expect(panel.locator(".sourceExcerpt").first).to_contain_text("breaking of Bread")
    page.goto(base + "?view=connections&id=connection%2Ff1eae7db34d0fdea")
    quote = panel.locator(".sourceExcerpt").first
    expect(quote).to_contain_text("Machine translation from Greek")
    quote.locator("summary").click()
    expect(quote.locator("[lang=grc]")).to_be_visible()
    expect(quote).to_contain_text("University of the Aegean")
    page.goto(daniel)
    expect(page.locator("#position")).to_have_text("Daniel 3:57–90")
    page.locator("#refs").click()
    expect(panel).to_contain_text(ROMAN)
    assert not errors, errors
    print(
        release["commit"],
        "verified manifest, credits, offline files and journeys",
        daniel,
    )
    context.close()


if __name__ == "__main__":
    base, manifest = sys.argv[1:]
    assert base.endswith("/")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM"), args=["--disable-webgl"]
        )
        check(browser, base, Path(manifest).read_bytes())
        check_red_hat(browser, base)
        check_red_map(browser, base)
        check_observatory(browser, base)
        check_trace(browser, base)
        check_pilgrim(browser, base)
        check_cosmos_catena(browser, base)
        check_touch(browser, base)
        check_epiphany(browser, base)
        browser.close()
