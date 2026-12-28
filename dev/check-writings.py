"""H17–18 and I05–07. Serve the packaged reader locally on port 4392."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PACKET = ROOT / ".local/history/Empyreum-Review.html"
URL = "http://127.0.0.1:4392/empyreum/"


def journey(browser, width, fallback):
    page = browser.new_page(
        viewport={"width": width, "height": 830},
        has_touch=width < 600,
        reduced_motion="reduce",
    )
    page.set_default_timeout(12000)
    errors, requests = [], []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("request", lambda req: requests.append(req.url))
    at = page.locator

    def click(label):
        page.get_by_role("button", name=label, exact=True).press("Enter")

    def audit():
        page.add_script_tag(path=ROOT / "web/node_modules/axe-core/axe.min.js")
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
        violations = page.evaluate(
            """async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])"""
        )
        assert not violations, violations

    page.goto(PACKET.as_uri())
    expect(at("article")).to_contain_text("5 April 2026")
    audit()
    click("Apostolic Fathers")
    expect(at(".hist article")).to_have_count(18)
    at(".hist input").fill("Ignatius of Antioch")
    expect(at(".hist article")).to_have_count(7)
    click("Epistle to the Ephesians")
    expect(at(".hist-text")).to_contain_text("Theophorus")
    expect(at(".hist-text")).not_to_contain_text("Longer Versions")
    audit()
    page.get_by_role("button", name="All texts").first.press("Enter")
    at(".hist input").fill("Didache")
    click("Didache")
    expect(at(".hist-text")).to_contain_text("Chapter XVI")
    assert all(url.startswith("file:") for url in requests)
    requests.clear()
    if fallback:
        page.route("**/constellation-*.js", lambda r: r.abort())
    page.route(
        "**/history/index-*.json", lambda r: r.fulfill(status=200, body="{}"), times=1
    )
    page.goto(URL + "?view=writings&q=John%201%3A1")
    expect(at("#readStar")).to_have_text("Retry")
    at("#readStar").click()
    expect(at("#related button")).to_have_count(4)
    expect(at("#stars option")).to_have_count(1)
    assert not any("reception-" in u or "collection-" in u for u in requests)
    if not fallback:
        star = at("#labels .neighbour:visible").first
        expect(star).to_be_visible()
        box = star.bounding_box()
        point = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        if width < 600:
            page.touchscreen.tap(*point)
        else:
            page.mouse.click(*point)
        expect(at(".hist-text")).to_be_visible()
        at("#dismiss").click()
    at("#related button").filter(has_text="Tractate 1").click()
    expect(at(".hist-text")).to_contain_text("apostolic lesson")
    click("WEB British · John 1:1")
    expect(at("#position")).to_have_text("John 1:1")
    at("#home").click()
    expect(at("#starFilter")).to_have_value("John 1:1")
    at("#starFilter").fill("Confessions")
    expect(at("#related button")).to_have_count(13)
    at("#related button").filter(has_text="Book 13").click()
    click("Show in sky")
    expect(at("#stars option")).to_have_count(29)
    expect(at("#related button").last).to_have_text("13 · Book 13")
    at("#starFilter").fill("John 1:111")
    expect(at("#related button")).to_have_count(0)
    at("#starFilter").fill("On John Homily 66")
    at("#related button").first.click()
    expect(at(".hist")).to_contain_text("Verse link withheld")
    assert not any("collection-" in u for u in requests)
    page.goto(URL + "?year")
    attach = at("#panelBody input[type=file]")
    attach.set_input_files(
        {
            "name": "bad.html",
            "mimeType": "text/html",
            "buffer": b'<script type="application/json" id="supplement">{}</script>',
        }
    )
    expect(at("#panelBody [role=status]")).to_contain_text("Could not verify")
    attach.set_input_files(PACKET)
    expect(at(".hist article")).to_contain_text("5 April 2026")
    use = page.get_by_label("Calendar", exact=True)
    date = page.get_by_label("Civil date")
    use.select_option(index=1)
    expect(at(".hist article")).to_contain_text("12 April 2026")
    date.fill("2025-04-20")
    expect(at(".hist article")).to_have_count(0)
    date.fill("2026-12-25")
    expect(at(".hist [role=status]")).to_contain_text("2 selected services")
    page.get_by_label("Feast and service").select_option(index=1)
    expect(at(".hist article")).to_contain_text("Matthew 2:1–12")
    use.select_option(index=0)
    date.fill("2026-12-25")
    audit()
    for part in ["John 1:1–5", "John 1:9–14"]:
        click(part)
        expect(at("#position")).to_have_text(part)
        click("Return to Liturgical Year")
        expect(date).to_have_value("2026-12-25")
        expect(at(".hist article")).to_contain_text("Nativity")
    click("Remove review file")
    expect(attach).to_be_visible()
    expect(at("#returnYear")).to_be_hidden()
    assert not errors, errors
    page.close()
    print(
        width,
        fallback,
        "writing stars, review, dates, readings, navigation and accessibility passed",
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", required=True)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=args.chromium,
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-unsafe-swiftshader",
            ],
        )
        for w, f in [(320, False), (1200, False), (390, True)]:
            journey(browser, w, f)
        browser.close()
