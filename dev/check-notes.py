"""Check the approved release on an isolated local server and reject altered pins."""

import argparse
import copy
import json
import os
import runpy
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

validate = runpy.run_path(str(Path(__file__).with_name("preview-notes.py")))["validate"]


def check(page, packet):
    at = page.locator
    page.goto(os.getenv("EMPYREUM_PREVIEW", "http://127.0.0.1:4392/empyreum/") + "?words")
    expect(at("#nativeText button").first).to_be_visible()
    for note in packet["notes"]:
        path = f"#w1/{note['stamp']}/{note['book']}/{note['verse'].split(':')[0]}/{note['id']}"
        page.goto(page.url.split("#")[0] + path)
        current = at("#nativeText [aria-current]")
        expect(current).to_have_attribute(
            "aria-label", f"{note['raw'].replace('/', '')} · {note['verse']} · {note['word']}"
        )
        expect(current).to_have_text(note["raw"].replace("/", ""))
        expect(at(".senseNote")).to_contain_text(note["note"])
        if "alternative" in note:
            expect(at(".senseNote")).to_contain_text(note["alternative"])
        if note["edition"] == "vulgclementine" and note["book"] == "Matt":
            expect(at("#nativeText")).to_contain_text(
                "verbum otiosum, quod locuti fuerint homines, reddent rationem"
            )
            expect(at("#wordInfo .pair")).to_have_count(0)
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
    at("#witness").select_option(index=2)
    at("#term").fill("λόγος")
    at("#spelling").select_option("lemma")
    at("#lookup button").click()
    coverage = at("#matches select").last
    coverage.select_option("note")
    hits = at(".wordHits button")
    expect(hits).to_have_count(4)
    restrict = at("#matches select").first
    restrict.select_option(
        at("#matches select option")
        .filter(has_text="John ·")
        .first.get_attribute("value")
    )
    expect(hits).to_have_count(3)
    hits.nth(1).click()
    expect(at("#wordInfo")).to_contain_text("No reviewed word alignment")
    at(".senseNote a").first.click()
    expect(at(".senseNote strong")).to_contain_text("Account")
    page.go_back()
    expect(at("#nativeText [aria-current]")).to_have_text("λόγος")
    at("#nativeText [aria-current]").press("Enter")
    expect(at("#wordInfo")).to_be_focused()
    page.keyboard.press("Escape")
    expect(at("#nativeText [aria-current]")).to_be_focused()
    coverage.select_option("aligned")
    expect(hits).to_have_count(1)
    at(".senseExamples summary").click()
    for _ in range(2):
        at(".senseExamples a").last.click()
        expect(at("#nativeText [aria-current]")).to_be_focused()
        expect(at(".senseNote")).to_contain_text("Imperative")
    print(page.viewport_size, "passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("packet", type=Path)
    parser.add_argument("site", type=Path)
    args = parser.parse_args()
    data = json.loads(args.packet.read_bytes())
    html = (args.site / "index.html").read_text()
    validate(args.site, data, html)
    assert html.count('id="wordNotes"') == 1
    for key in ("id", "raw", "stamp", "word"):
        bad = copy.deepcopy(data)
        bad["notes"][0][key] = 0 if key == "word" else "stale"
        try:
            validate(args.site, bad, html)
        except ValueError:
            continue
        raise AssertionError(key)
    with sync_playwright() as driver:
        browser = driver.chromium.launch(
            executable_path=os.getenv("CHROMIUM"), args=["--disable-webgl"]
        )
        for width in (320, 393, 1366):
            page = browser.new_page(
                viewport={"width": width, "height": 800}, reduced_motion="reduce"
            )
            page.set_default_timeout(6000)
            check(page, data)
            page.close()
        browser.close()
