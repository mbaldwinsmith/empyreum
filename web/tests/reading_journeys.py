"""Run with Python Playwright and Chromium against a staged Pages build.

python web/tests/reading_journeys.py http://localhost:4173/empyreum/
Set CHROMIUM to use an installed executable. No writes to the release.
"""

import json
import os
import sys
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright


def check(page, base):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    pin = Path(__file__).resolve().parents[1] / "src" / "early-pin.json"
    key = json.loads(pin.read_text())["sha256"] + ".0.1"

    def text(label):
        return page.get_by_text(label, exact=True).first

    page.goto(urljoin(base, "?view=writings"))
    page.locator("#related button").first.wait_for()
    groups = page.locator("#stars")
    total = page.evaluate("""() => {
        const picker = document.querySelector('#stars')
        const ids = []
        for (const opt of picker.options) {
            picker.value = opt.value
            picker.dispatchEvent(new Event('change'))
            ids.push(...Array.from(document.querySelectorAll('#related button'), b => b.dataset.star))
        }
        if (new Set(ids).size !== ids.length) throw Error('Repeated reading')
        return ids.length
    }""")
    voices = page.locator('meta[name="voices-release"]').count()
    assert total == (1897 if voices else 1046)
    assert f"{total:,} writings" in page.locator("#skyEdition").inner_text()
    assert groups.locator("option").count() == (75 if voices else 31)
    page.locator("#starFilter").fill("On John Homily 66")
    page.locator("#related button").first.click()
    page.get_by_text("Verse link withheld", exact=False).first.wait_for()
    page.locator("#dismiss").click()
    page.locator("#starFilter").fill("John 1:1")
    rows = page.locator("#related button")
    assert rows.count() == 4
    selected = rows.nth(2)
    label = selected.inner_text().split(" · ", 1)[1]
    selected.click()
    page.locator(".hist-text").wait_for()
    text("Back to writing group").click()
    assert page.evaluate("document.activeElement.textContent") == label
    page.locator("#dismiss").click()
    assert page.locator("#starFilter").input_value() == "John 1:1"

    page.goto(urljoin(base, "?year&service=" + key))
    page.get_by_role("button", name="John 1:1–5", exact=True).first.click()
    page.locator("#refs").click()
    text("History · read the Fathers").click()
    text("Search & filter writings").click()
    page.get_by_label("Writing order").select_option(index=1)
    page.locator(".hist article button").first.click()
    page.locator(".hist-text").wait_for()
    page.get_by_label("Jump to a paragraph or chapter").select_option(index=2)
    paragraph = page.evaluate("document.activeElement.textContent")
    page.locator("#dismiss").click()
    page.locator("#home").click()
    page.locator("#rings").click()
    if not page.locator("#openHistory").is_visible():
        page.locator("#menu").click()
    page.locator("#openHistory").click()
    page.locator(".hist-text").wait_for()
    assert page.evaluate("document.activeElement.textContent") == paragraph
    target = text("Link to this passage · 2").evaluate("el => el.href")
    assert "order=date" in target and "writing=" in target and "view=empyrean" in target
    page.goto(target)
    page.locator(".hist-text").wait_for()
    assert page.evaluate("document.activeElement.textContent") == paragraph
    assert page.locator("#rings").get_attribute("aria-pressed") == "true"
    page.locator("#dismiss").click()
    page.locator("#returnYear").click()
    page.get_by_role("button", name="John 1:1–5", exact=True).first.wait_for()
    page.get_by_label("Civil date").fill("2099-01-02")
    page.get_by_text("No entry for this date", exact=False).wait_for()
    assert page.locator(".hist article").count() == 0
    page.locator("#dismiss").click()
    page.locator("#refs").click()
    text("Find this passage in the Liturgical Year").click()
    page.locator("#panelBody button", has_text="John 1:1–5").first.click()
    page.get_by_role("button", name="John 1:1–5", exact=True).first.wait_for()
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        for graphics in (False, True):
            browser = pw.chromium.launch(
                executable_path=os.getenv("CHROMIUM"),
                args=["--enable-unsafe-swiftshader"] if graphics else ["--disable-webgl"],
            )
            for width in (320, 1200):
                page = browser.new_page(viewport={"width": width, "height": 800})
                page.set_default_timeout(10000)
                check(page, sys.argv[1])
                print(width, "WebGL2", page.evaluate(
                    "!!document.createElement('canvas').getContext('webgl2')"
                ), "passed", flush=True)
                page.close()
            browser.close()
