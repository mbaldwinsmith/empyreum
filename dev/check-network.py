"""Exercise the pinned Pages network, including verified failures, without external requests."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4392/empyreum/"
AXE = Path(__file__).resolve().parents[1] / "web/node_modules/axe-core/axe.min.js"


def follow_line(page):
    at = page.locator
    coords = """e=>{const r=e.getBoundingClientRect(), f=k=>parseFloat(e.style.getPropertyValue(k));
        return [r.x+r.width/2+f('--dx'),r.y+r.height/2+f('--dy'),parseInt(e.textContent)]}"""
    x, y, _ = at("#labels .highlight:visible").first.evaluate(coords)
    for neighbour in at("#labels .neighbour:visible").all():
        a, b, n = neighbour.evaluate(coords)
        for fraction in (0.5, 0.7, 0.35):
            p, q = x + (a - x) * fraction, y + (b - y) * fraction
            page.mouse.move(p, q)
            if not at("#lineHint").is_visible():
                continue
            hint = at("#lineHint").text_content()
            if " / " in hint or not hint.startswith(f"{n} · "):
                continue
            page.mouse.click(p, q)
            first = at(".sourceRow strong").first
            expect(first).to_be_visible()
            citation = first.inner_text()
            at("#dismiss").click()
            at("#related button").nth(n - 1).press("Enter")
            expect(first).to_have_text(citation)
            at("#dismiss").click()
            return
    raise AssertionError("No selectable book link")


def journey(browser, width):
    page = browser.new_page(
        viewport={"width": width, "height": 870}, reduced_motion="reduce"
    )
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request.url))
    at = page.locator
    page.goto(URL)
    expect(at("#camera")).to_be_visible()
    expect(at("#linkCount")).to_contain_text("1–8 / 66")
    assert not any("/network/" in url or "/scripture/" in url for url in requests)
    if width > 900:
        follow_line(page)
    at("#nextLinks").click()
    expect(at("#linkCount")).to_contain_text("9–16")
    at("#prevLinks").click()
    at("#related button").first.click()
    expect(at(".sourceRow")).to_have_count(8)
    expect(at(".sourceRow").first).to_contain_text("Ps.104.24")
    expect(at(".sourceRow").first).to_contain_text("Psalms 103:24")
    other = at(".sourceRow").filter(has_text="Book connection only").first
    for _ in range(10):
        if other.count():
            break
        at("#panelBody").get_by_role("button", name="Next", exact=True).click()
    expect(other).to_be_visible()
    other.get_by_role("button", name="Show in WEB British", exact=False).click()
    expect(other).to_contain_text("Reading in WEB British")
    at("#panelBody").get_by_role(
        "button", name="Matching addresses", exact=False
    ).click()
    expect(at(".sourceRow button").first).to_be_visible()
    page.add_script_tag(path=AXE)
    assert (
        page.evaluate("""async()=> (await axe.run(document,{
        runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}
        })).violations.map(v=>v.id)""")
        == []
    )
    at("#dismiss").click()
    at("#direction").select_option("off")
    expect(at("#related")).to_be_hidden()
    at("#direction").select_option("both")
    at("#stars").select_option(label="Tobit")
    expect(at("#linkCount")).to_contain_text("WEB notes")
    at("#related button").filter(has_text="2 Kings").click()
    expect(at("#panelBody")).to_contain_text("2 Kings 17:23")
    expect(at("#panelBody")).to_contain_text("continues a list")
    at("#dismiss").click()
    at("#stars").select_option(label="Genesis")
    at("#level").select_option(index=1)
    expect(at("#related")).to_contain_text("Job 26")
    expect(at("#workspace")).to_be_hidden()
    assert not any(
        "/scripture/" in url and not url.endswith("/index.json") for url in requests
    )
    at("#related button").filter(has_text="Job 26").click()
    expect(at(".sourceRow strong").first).to_contain_text("Gen.1.")
    at("#dismiss").click()
    at("#level").select_option(index=2)
    at("#direction").select_option("out")
    expect(at("#related button").first).to_contain_text("→")
    for _ in range(12):
        target = at("#related button").filter(has_text="John 1:2 ·")
        if target.count():
            break
        at("#nextLinks").click()
    target.first.click()
    expect(at(".sourceRow").first).to_contain_text("Gen.1.1 → John.1.1–John.1.3")
    at(".sourceRow button").last.click()
    expect(at("#position")).to_contain_text("John 1:1–3")
    at("#home").click()
    at("#stars").select_option(label="John 1:2")
    at("#direction").select_option("in")
    expect(at("#related button").first).to_contain_text("←")
    for _ in range(12):
        if at("#related button").filter(has_text="Genesis 1:1 ·").count():
            break
        at("#nextLinks").click()
    expect(at("#related")).to_contain_text("Genesis 1:1")
    at("#related button").filter(has_text="Genesis 1:1 ·").first.click()
    expect(at(".sourceRow").first).to_contain_text("Source line 18")
    at(".sourceRow summary").first.click()
    expect(at(".sourceRow pre").first).to_contain_text("openbible/18")
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    assert not errors, errors
    page.close()
    print(width, "three levels, direction, evidence, range and correction passed")


def traditions(browser, width):
    page = browser.new_page(
        viewport={"width": width, "height": 850}, reduced_motion="reduce"
    )
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    at = page.locator
    page.goto(URL)
    at("#stars").select_option(label="Psalms")
    expect(at("#related")).to_contain_text("Wisdom of Solomon")
    at("#level").select_option(index=1)
    at("#stars").select_option(label="Psalms 50")
    expect(at("#related")).to_contain_text("2 Samuel 11")
    at("#level").select_option(index=2)
    at("#stars").select_option(label="Psalms 50:3")
    at("#related button").filter(has_text="2 Samuel 11:4").click()
    expect(at(".sourceRow").first).to_contain_text("Ps.51.1–Ps.51.19")
    at(".sourceRow").first.get_by_role("button", name="Psalms 50:3–21").click()
    expect(at("#position")).to_contain_text("Psalms 50:3–21")
    at("#home").click()
    at("#level").select_option(index=0)
    at("#stars").select_option(label="2 Maccabees")
    at("#level").select_option(index=1)
    expect(at("#linkCount")).to_have_text("No local notes")
    at("#bookLinks").click()
    at("#related button").filter(has_text="Deuteronomy").click()
    expect(at("#panelBody")).to_contain_text("WEB British")
    expect(at("#panelBody")).to_contain_text("Deuteronomy 32:36")
    at(".sourceRow").last.get_by_role("button", name="2 Maccabees 7:6").click()
    expect(at("#position")).to_have_text("2 Maccabees 7:6")
    at("#refs").click()
    expect(at("#panelBody")).to_contain_text("Deuteronomy 32:36")
    at("#dismiss").click()
    at("#home").click()
    expect(at("#related")).to_contain_text("Deuteronomy 32:36")
    at("#level").select_option(index=1)
    at("#related button").filter(has_text="Deuteronomy 32").click()
    at(".sourceRow").get_by_role("button", name="Deuteronomy 32:36").click()
    expect(at("#position")).to_contain_text("Deuteronomy 32:36")
    at("#home").click()
    expect(at("#related")).to_contain_text("2 Maccabees 7:6")
    assert not errors, errors
    page.close()
    print(
        width, "Miserere, Wisdom, Deuterocanon across editions and reverse links passed"
    )


def recovery(browser):
    page = browser.new_page()
    at = page.locator
    page.route("**/network/*.json", lambda route: route.fulfill(body="[]"))
    page.goto(URL)
    at("#level").select_option(index=1)
    expect(at("#linkCount")).to_have_text("Links unavailable")
    expect(at("#related")).to_be_hidden()
    page.unroute("**/network/*.json")
    at("#retryLinks").click()
    expect(at("#related button").first).to_be_visible()
    at("#readStar").click()
    expect(at("#heading")).to_have_text("Genesis 1")
    page.close()
    print("damage and retry passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=parser.parse_args().chromium, args=["--disable-webgl"]
        )
        for width in (1366, 320):
            journey(browser, width)
            traditions(browser, width)
        recovery(browser)
        browser.close()
