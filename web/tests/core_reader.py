"""D09–10, F10 and the engineering portion of E10. Use a complete local build."""

import os
import subprocess
import sys
from time import monotonic
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROMAN = "Benedicite · Roman Sunday Lauds"
ODE = "Byzantine Matins · Ode VIII"


def find(page, query, label=None):
    at = page.locator
    if not at("#query").is_visible():
        at("#position").click()
    at("#query").fill(query)
    at("#query").press("Enter")
    at("#hits button").first.click()
    expect(at("#position")).to_have_text(label or query)
    expect(at("#passages p").first).to_be_visible()


def share_print(browser, page, evidence):
    at = page.locator
    label = at("#position").inner_text()
    at("#lectio").click()
    url = at("#quietLink").evaluate("a=>a.href")
    text = at("#quietText").inner_text()
    assert text and urlsplit(url).fragment == urlsplit(page.url).fragment
    page.evaluate("window.print=()=>window.printRequested=true")
    at("#quietPrint").click()
    assert page.evaluate(
        "window.printRequested && document.querySelector('#quietNotes').open"
    )
    pdf = page.pdf()
    raw = subprocess.check_output(["pdftotext", "-", "-"], input=pdf)
    printed = " ".join(raw.decode().split())
    assert evidence in printed, printed[:500]
    page.evaluate("dispatchEvent(new Event('afterprint'))")
    assert not at("#quietNotes").evaluate("d=>d.open")
    fresh = browser.new_page()
    fresh.goto(url)
    expect(fresh.locator("#quietTitle")).to_have_text(label)
    expect(fresh.locator("#quietText")).to_have_text(text, use_inner_text=True)
    fresh.close()
    at("#quietExit").click()
    print("Printed and reopened", label, flush=True)


def check(browser, url, width):
    page = browser.new_page(
        viewport={"width": width, "height": 820}, reduced_motion="reduce"
    )
    at = page.locator
    panel = at("#panelBody")
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.context.route(
        "https://**/*", lambda r: r.fulfill(body="Source destination intercepted")
    )

    def edition(i):
        if not at("#query").is_visible():
            at("#position").click()
        at("#edition").select_option(index=i)
        expect(at("#loading")).to_be_hidden()
        if at("#editionGap").is_visible():
            at("#editionGap button").first.click()
        expect(at("#loading")).to_be_hidden()

    def compare(i):
        if not at("#compare").is_visible():
            at("#moreTools").click()
        at("#compare").click()
        at(".pairControls select").select_option(str(i))
        expect(at(".pair").first).to_be_visible()

    start = monotonic()
    page.goto(url)
    at("#readStar").click()
    expect(at("#reading")).to_be_visible()
    assert not page.evaluate(
        "document.createElement('canvas').getContext('webgl2') !== null"
    )
    opened = monotonic()
    find(page, "Benedicite", "Daniel 3:57–90")
    print(
        width,
        "first reading and title lookup (ms)",
        round(1000 * (opened - start)),
        round(1000 * (monotonic() - opened)),
        flush=True,
    )
    at("#refs").click()
    expect(panel).to_contain_text("In worship via WEB British")
    expect(panel).to_contain_text(ROMAN)
    panel.get_by_text("Brenton Septuagint · Daniel (Greek) 3:59", exact=True).click()
    expect(at("#position")).to_have_text("Daniel (Greek) 3:59")
    at("#refs").click()
    expect(panel).to_contain_text(ODE)
    expect(panel).to_contain_text("Douay–Rheims · Daniel 3:58")
    panel.get_by_text(
        "WEB British · comparison · Daniel (Greek) 3:60", exact=True
    ).click()
    expect(at("#position")).to_have_text("Daniel (Greek) 3:60")
    find(page, "Benedicite", "Daniel (Greek) 3:58–90")
    at("#refs").click()
    panel.get_by_text(ROMAN, exact=True).click()
    at("#readStar").click()
    expect(panel).to_contain_text("weeks I and III")
    with page.expect_popup() as tab:
        panel.locator(".hist a").first.click()
    tab.value.wait_for_load_state()
    assert urlsplit(tab.value.url).hostname == "www.vatican.va"
    tab.value.close()
    panel.get_by_text(ODE, exact=True).click()
    expect(panel).to_contain_text("Canon")
    panel.get_by_text("Daniel (Greek) 3:58–60", exact=True).click()
    expect(at("#position")).to_have_text("Daniel (Greek) 3:58–60")
    share_print(browser, page, "Roman Sunday Lauds")
    other = "The brothers and the song · compassion"
    find(page, "2 Maccabees 7:6")
    at("#refs").click()
    panel.get_by_text(other, exact=True).click()
    at("#readStar").click()
    panel.get_by_text("Deuteronomy 32:36", exact=True).first.click()
    expect(at("#position")).to_have_text("Deuteronomy 32:36")
    share_print(browser, page, other)
    find(page, "Psalm 151", "Psalm 151 1")
    for i, esther in [(1, "Esther (Greek)"), (0, "Esther")]:
        edition(i)
        if i:
            find(page, "Psalms 151")
        find(page, esther + " 1:1")
        find(page, "Genesis 50")
        at(".next").first.click()
        expect(at("#position")).to_have_text("Exodus 1")
        at(".prev").first.click()
        expect(at("#position")).to_have_text("Genesis 50")
    find(page, "Genesis 36:2")
    at("#refs").click()
    expect(panel).to_contain_text("No publisher references are included here")
    expect(panel).not_to_contain_text(ROMAN)
    page.keyboard.press("Escape")
    find(page, "John 3:16")
    find(page, "2 Maccabees 7:6")
    find(page, "Miserere", "Psalms 50")
    compare(2)
    expect(at(".pair")).to_have_count(21)
    expect(at(".pair").first).to_contain_text("No numbered counterpart")
    at(".pair").nth(2).locator("button").nth(1).click()
    expect(at("#position")).to_have_text("Psalms 51:1")
    compare(0)
    expect(at(".pair")).to_contain_text("Psalms 50:3")
    page.keyboard.press("Escape")
    assert not errors, errors
    page.close()
    print(width, "reader and comparison passed", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM"), args=["--disable-webgl"]
        )
        for width in (390, 1200):
            check(browser, sys.argv[1], width)
        browser.close()
