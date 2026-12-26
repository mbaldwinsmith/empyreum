"""Check the standalone digest-pinned reader and the optional private attachment."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

AXE = Path(__file__).resolve().parents[1] / "web/node_modules/axe-core/axe.min.js"
URL = "http://127.0.0.1:4392/empyreum/?history"


def journey(browser, width, packet):
    page = browser.new_page(viewport={"width": width, "height": 840})
    at = page.locator
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda req: requests.append(req.url))
    page.set_default_timeout(15000)

    def audit():
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
        issues = page.evaluate(
            """async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])"""
        )
        assert not issues, issues

    page.goto(packet.resolve().as_uri())
    page.add_script_tag(path=AXE)

    def click(name):
        page.get_by_role("button", name=name, exact=True).press("Enter")

    def search(text):
        field = at(".hist input")
        field.fill(text)
        field.press("Enter")

    expect(at(".hist")).to_contain_text("1,027 texts")
    expect(at(".event")).to_have_count(7)
    expect(at(".reception")).to_have_count(4)
    expect(at(".hist")).to_contain_text("Alternative")
    audit()
    click("Writings")
    search("Confessions")
    click("Book 1")
    expect(at(".hist-text")).to_contain_text("restless")
    at(".hist select").select_option(index=6)
    expect(at(".hist-text > *").nth(5)).to_be_focused()
    click("Next · Book 2")
    expect(at(".hist")).to_contain_text("Date unknown")
    audit()
    click("Writings")
    search("restless")
    click("Book 1")
    at(".hist button").filter(has_text="First matching").click()
    assert at(".hist-text mark").count()
    click("Sources & exceptions")
    expect(at(".hist")).to_contain_text("46 files withheld")
    expect(at(".hist")).to_contain_text("8 verse links withheld")
    click("John Chrysostom · On John · Homily 66")
    expect(at(".hist")).to_contain_text("Verse link withheld")
    expect(at(".hist a").filter(has_text="WEB British")).to_have_count(0)
    assert all(r.startswith("file:") for r in requests), requests[:5]
    requests.clear()
    page.goto(URL.split("?")[0])
    expect(at("#openHistory")).to_have_text("History & writings")
    assert not any("/history/" in u for u in requests)
    page.route(
        "**/history/index-*.json",
        lambda route: route.fulfill(status=200, body="{}"),
        times=1,
    )
    at("#library").click()
    at("#openHistory").click()
    click("Retry History")
    expect(at(".hist")).to_contain_text("1,027 texts")
    assert len([u for u in requests if "/history/" in u]) == 2
    click("Writings")
    search("John 1:1")
    expect(at(".hist article")).to_have_count(4)
    page.route(
        "**/history/*.json", lambda route: route.fulfill(status=200, body="[]"), times=1
    )
    click("Tractate 1")
    click("Retry text")
    expect(at(".hist-text")).to_contain_text("apostolic lesson")
    assert not any("/history/collection-" in u for u in requests)
    click("WEB British · John 1:1")
    expect(at("#position")).to_have_text("John 1:1")
    # Fresh reader, no cached directory, open History from the passage.
    page.reload()
    expect(at("#position")).to_have_text("John 1:1")
    at("#refs").click()
    click("History · read the Fathers")
    expect(at(".hist article")).to_have_count(4)
    click("Homily 2")
    expect(at(".hist-text")).to_contain_text("Were John")
    page.goto(URL)
    page.add_script_tag(path=AXE)
    expect(at(".hist")).to_contain_text("1,027 texts")
    click("Writings")
    search("Confessions")
    click("Book 1")
    expect(at(".hist-text")).to_contain_text("restless")
    audit()
    click("Writings")
    search("restless")
    expect(at(".hist article")).to_have_count(0)
    page.route(
        "**/history/collection-*.json",
        lambda route: route.fulfill(status=200, body="{}"),
        times=1,
    )
    click("Search full text")
    expect(at(".hist [role=status]")).to_contain_text("unavailable")
    click("Search full text")
    click("Book 1")
    expect(at(".hist-text mark").first).to_contain_text("restless")
    click("Sources & exceptions")
    click("John Chrysostom · On John · Homily 66")
    expect(at(".hist")).to_contain_text("Verse link withheld")
    expect(at(".hist a").filter(has_text="WEB British")).to_have_count(0)
    assert len([u for u in requests if "/history/collection-" in u]) == 2
    page.goto(URL + "=local")
    attach = at("#panelBody input[type=file]")
    attach.set_input_files(
        {
            "name": "bad.html",
            "mimeType": "text/html",
            "buffer": b'<script type="application/json" id="history-data">{}</script><script>alert(1)</script>',
        }
    )
    expect(at("#panelBody [role=status]")).to_contain_text("damaged")
    attach.set_input_files(packet)
    page.add_script_tag(path=AXE)
    click("Writings")
    search("John 1:1")
    expect(at(".hist article")).to_have_count(4)
    click("Tractate 1")
    expect(at(".hist")).to_contain_text("406–407")
    audit()
    click("WEB British · John 1:1")
    expect(at("#position")).to_have_text("John 1:1")
    at("#refs").click()
    click("History · read the Fathers")
    expect(at(".hist article")).to_have_count(4)
    click("Homily 2")
    expect(at(".hist")).to_contain_text("388–395")
    at("#dismiss").click()
    expect(at("#position")).to_have_text("John 1:1")
    at("#refs").click()
    click("History · read the Fathers")
    click("Remove local history")
    expect(attach).to_be_visible()
    assert not errors, errors
    page.close()
    print(
        width,
        "offline chronology, text, integrity, Scripture return and accessibility passed",
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", required=True)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=args.chromium, args=["--disable-webgl"]
        )
        for width in (320, 1200):
            journey(
                browser, width, AXE.parents[3] / ".local/history/Empyreum-History.html"
            )
        browser.close()
