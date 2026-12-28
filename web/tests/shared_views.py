"""Reopen published journeys in clean tabs. Run like reading_journeys.py."""
import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright, expect
from reading_journeys import check as reception

KEY = json.loads((Path(__file__).resolve().parents[1] / "src/early-pin.json").read_text())["sha256"] + ".0.1"


def check(browser, base, width, text_only):
    errors = []

    def fresh(url):
        page = browser.new_page(viewport={"width": width, "height": 820})
        if text_only:
            page.add_init_script("HTMLCanvasElement.prototype.getContext = () => null")
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_default_timeout(18000)
        page.goto(url)
        return page

    def reopen(page, url=None):
        target = url or page.url
        page.close()
        return fresh(target)

    p = fresh(base + "?year&service=" + KEY)
    p.get_by_role("button", name="John 1:1–5", exact=True).first.click()
    p.click("#home")
    p.click("#rings")
    p.select_option("#direction", "out")
    p = reopen(p)
    expect(p.locator("#rings")).to_have_attribute("aria-pressed", "true")
    expect(p.locator("#direction")).to_have_value("out")
    p.click("#allVerses")
    expect(p.locator("#fieldTitle")).to_have_text("John 1:1–5")
    p.click("#threadsToggle")
    p = reopen(p)
    expect(p.locator("#fieldTitle")).to_have_text("John 1:1–5")
    expect(p.locator("#threadsToggle")).to_have_attribute("aria-pressed", "true")
    p.click("#fieldRead")
    p.click("#lectio")
    p.click("#quietNotes summary")
    p.click("#trailToggle")
    p = reopen(p, p.locator("#quietLink").evaluate("e=>e.href"))
    expect(p.locator("#quietText p")).to_have_count(5)
    expect(p.locator("#trail")).to_be_empty()
    p.click("#quietExit")
    p.click("#returnYear")
    p.get_by_role("button", name="John 1:1–5", exact=True).first.wait_for()
    p.click("#dismiss")
    if not p.is_visible("#thread"):
        p.click("#menu")
    p.click("#thread")
    p.get_by_text("Trace thread", exact=True).click()
    p.get_by_text("Copy thread link", exact=True).wait_for()
    p = reopen(p)
    p.get_by_text("Copy thread link", exact=True).wait_for()
    p.click("#dismiss")
    expect(p.locator("#position")).to_have_text("John 1:1–5")
    expect(p.locator("#returnYear")).to_be_visible()
    p = reopen(p, base + "?view=all")
    p.select_option("#fieldBook", label="Luke")
    p.select_option("#fieldVerse", index=4)
    p = reopen(p)
    expect(p.locator("#fieldTitle")).to_have_text("Luke 1:5")
    p.click("#freeSky")
    p.click("#readStar")
    expect(p.locator("#position")).to_have_text("Luke 1:5")
    if text_only:
        reception(p, base)
    assert not errors, errors
    print(width, "text only" if text_only else "graphics", "passed", flush=True)
    p.close()


if __name__ == "__main__":
    expect.set_options(timeout=15000)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--enable-unsafe-swiftshader"])
        for text in (True, False):
            for w in (320, 1200):
                check(b, sys.argv[1], w, text)
        b.close()
