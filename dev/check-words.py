"""Test the actual language packages, connections and constellation on Pages preview."""

import argparse
import os
import time

from playwright.sync_api import expect, sync_playwright

URL = os.getenv("EMPYREUM_PREVIEW", "http://127.0.0.1:4392/empyreum/")


def check(browser, width, words_only=False):
    p = browser.new_page(
        viewport={"width": width, "height": 820}, has_touch=True, reduced_motion="reduce"
    )
    p.set_default_timeout(12000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    at = p.locator
    p.goto(URL+"?words")
    expect(at("#nativeTitle")).to_have_text("Gen 1")
    expect(at("#nativeText p").first).to_have_attribute("dir", "rtl")

    def query(text, mode):
        at("#term").fill(text)
        at("#spelling").select_option(mode)
        begin = time.monotonic()
        at("#lookup button").click()
        expect(at("#wordStatus")).to_contain_text("matches")
        assert at("#matches button").count()
        return round((time.monotonic() - begin) * 1000)

    cold = query("בראשית", "relaxed")
    warm = query("בראשית", "relaxed")
    at("#matches button").first.focus()
    p.keyboard.press("Enter")
    expect(at("#wordInfo")).to_contain_text("Gen 1:1")
    p.reload()
    expect(at("#wordInfo")).to_contain_text("Gen 1:1")
    assert at("#nativeText [aria-current]").count() == 1
    assert at("#nativeText button").evaluate_all(
        """buttons => buttons.length > 0 && buttons.every(b =>
            b.getAttribute('aria-label').startsWith(b.textContent + ' · '))"""
    )
    at("#witness").select_option(index=1)
    query("ἀρχή", "relaxed")
    at("#matches button").first.click()
    expect(at("#wordInfo")).to_contain_text("Genesis 1:1")
    at("#witness").select_option(index=2)
    query("λόγος", "exact")
    exact = at("#wordStatus").inner_text()
    query("λόγος", "lemma")
    assert exact != at("#wordStatus").inner_text()
    at("#nativeBook").select_option(label="John")
    words = at("#nativeText p").first.get_by_role("button", name="λόγος")
    expect(words).to_have_count(3)
    words.nth(1).tap()
    expect(at("#wordInfo")).not_to_contain_text("Compare with")
    words.first.click()
    link = p.url
    at("#wordInfo a").filter(has_text="Compare with").click()
    expect(at("#wordInfo")).to_contain_text("Verbum")
    expect(at("#nativeText [aria-current]")).to_have_text("Verbum")
    at("#wordInfo a").filter(has_text="Return to source").click()
    expect(at("#nativeText [aria-current]")).to_have_text("λόγος")
    assert link == p.url
    p.set_viewport_size({"width": 820, "height": width})
    expect(at("#nativeText [aria-current]")).to_be_in_viewport(ratio=0.95)
    expect(at("#nativeText [aria-current]")).to_have_text("λόγος")
    p.set_viewport_size({"width": width, "height": 820})
    p.goto(link.rsplit("/", 1)[0] + "/missing-token")
    p.reload()
    expect(at("#bookState")).to_contain_text("Word not found")
    expect(words).to_have_count(3)
    at("#bookState a").click()
    expect(at("#nativeText [aria-current]")).to_have_count(0)
    at("#witness").select_option(index=3)
    query("Verbum", "exact")
    at("#matches button").first.click()
    expect(at("#wordInfo")).to_be_visible()
    assert p.evaluate("document.body.scrollWidth <= innerWidth")
    if words_only:
        assert not errors, errors
        print(width, "word searches and exact return passed", cold, warm)
        p.close()
        return
    p.route("**/words/*/s*.json", lambda r: r.abort())
    p.reload()
    expect(at("#wordControls")).to_be_visible()
    at("#lookup button").click()
    expect(at("#wordStatus")).to_contain_text("unavailable")
    p.goto(URL)
    at("#readStar").click()
    at("#query").fill("Daniel 3:58")
    at("#query").press("Enter")
    at("#hits button").first.click()
    at("#refs").click()
    at("#panelBody button").filter(has_text="Brenton").click()
    expect(at("#position")).to_contain_text("3:59")
    at("#back").click()
    expect(at("#position")).to_contain_text("3:58")
    at("#edition").select_option(index=2)
    expect(at("#heading")).to_have_text("Genesis 1")
    at("#query").fill("Deuteronomy 32:36")
    at("#query").press("Enter")
    at("#hits button").first.click()
    at("#refs").click()
    assert at("#panelBody details").count()
    at("#dismiss").click()
    at("#cosmos").click()
    at("#atlas").evaluate("e=>e.style.filter='grayscale(1)'")
    expect(at("#stars option:checked")).to_contain_text("32:36")
    at("#related button").filter(has_text="Hebrews 10:30").click()
    expect(at("#panelBody details[open]")).to_contain_text("publisher")
    at("#panelBody details[open] button").filter(has_text="Hebrews 10:30").click()
    expect(at("#position")).to_have_text("Hebrews 10:30")
    at("#home").click()
    at("#key").click()
    expect(at("#panelBody")).to_contain_text("Scripture")
    at("#dismiss").click()
    at("#level").select_option(index=0)
    expect(at("#stars option")).to_have_count(81)
    at("#stars").select_option(label="Ruth")
    at("#readStar").click()
    expect(at("#heading")).to_have_text("Ruth 1")
    assert not errors, errors
    print(width, "passed, first and warm searches (ms)", cold, warm, link)
    p.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", default=os.getenv("CHROMIUM"))
    parser.add_argument("--words-only", action="store_true")
    args = parser.parse_args()
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=args.chromium)
        for width in (375, 1200, 320):
            check(browser, width, args.words_only)
        browser.close()
