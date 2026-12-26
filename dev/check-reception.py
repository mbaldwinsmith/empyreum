"""Check the standalone digest-pinned reader and the optional private attachment."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

AXE = Path(__file__).resolve().parents[1] / "web/node_modules/axe-core/axe.min.js"
URL = "http://127.0.0.1:4392/empyreum/?sources"


def journey(browser, width, packet):
    page = browser.new_page(viewport={"width": width, "height": 840})
    at = page.locator
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda req: requests.append(req.url))
    page.set_default_timeout(8000)

    def audit():
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
        issues = page.evaluate(
            """async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])"""
        )
        assert not issues, issues

    page.goto(packet.resolve().as_uri())
    page.add_script_tag(path=AXE)
    search = at(".reception input")
    state = at(".reception [role=status]")
    expect(state).to_contain_text("68,240")
    search.fill("John 1:1")
    expect(state).to_contain_text("of 100 entries")
    at(".reception button").filter(has_text="Next").press("Enter")
    expect(state).to_contain_text("13–24")
    for n in [45943, 54152]:
        search.fill("#" + str(n))
        expect(at("article p").first).to_have_text("Work unconfirmed")
    search.fill("Daniel 13:1")
    expect(at("article")).to_have_count(3)
    expect(at("article a")).to_have_count(3)
    search.fill("missing xyz")
    expect(at("article")).to_have_count(0)
    at("button").filter(has_text="Reading room").press("Enter")
    at("select:visible").select_option(label="Councils")
    expect(at("article")).to_have_count(15)
    search.fill("Nicaea II")
    expect(at("article")).to_have_count(2)
    audit()
    page.goto(URL.split("?")[0])
    expect(at("#thread")).to_be_visible()
    assert not any("reception-" in u for u in requests)
    at("#library").click()
    expect(at("#sourceIndex")).to_have_text("Fathers and Tradition")
    page.route(
        "**/reception-*.json",
        lambda route: route.fulfill(status=200, body="{}"),
        times=1,
    )
    at("#sourceIndex").click()
    at("#panelBody button").filter(has_text="Retry index").click()
    expect(state).to_contain_text("68,240")
    search.fill("#27944")
    at(".reception article button").filter(has_text="WEB British").press("Enter")
    expect(at("#position")).to_have_text("John 1:1")
    at("#refs").click()
    at("#panelBody button").filter(has_text="Fathers and Tradition").first.click()
    expect(state).to_contain_text("of 100 entries")
    assert len([u for u in requests if "reception-" in u]) == 2
    at("#dismiss").click()
    at("#home").click()
    at("#thread").click()
    at(".trails button").filter(has_text="Browse Fathers").click()
    expect(state).to_contain_text("68,240")
    page.goto(URL)
    expect(state).to_contain_text("68,240")
    page.goto(URL + "=local")
    page.add_script_tag(path=AXE)
    attach = at(".sourceFile")
    raw = packet.read_bytes()
    attach.set_input_files(
        {
            "name": "test.html",
            "mimeType": "text/html",
            "buffer": raw.replace(b"Jerome", b"Edited"),
        }
    )
    expect(at("#panelBody [role=status]")).to_contain_text("damaged")
    expect(at(".reception")).to_have_count(0)
    attach.set_input_files(packet)
    expect(state).to_contain_text("68,240")
    audit()
    search.fill("#27944")
    expect(at(".reception article h3")).to_contain_text("as quoted by Aquinas")
    at(".reception article button").filter(has_text="WEB British").press("Enter")
    expect(at("#position")).to_have_text("John 1:1")
    at("#refs").click()
    at("#panelBody button").filter(has_text="local index").click()
    expect(state).to_contain_text("of 100 entries")
    at(".reception select:visible").select_option(label="Augustine of Hippo")
    assert at(".reception article").count() > 0
    audit()
    at("#panelBody button").filter(has_text="Remove local").press("Enter")
    expect(attach).to_be_visible()
    at("#dismiss").click()
    at("#refs").click()
    expect(at("#panelBody button").filter(has_text="local index")).to_have_count(0)
    assert not errors, errors
    assert not [
        u
        for u in requests
        if u.startswith("http") and not u.startswith(URL.split("?")[0])
    ]
    page.close()
    print(
        width,
        "offline catalogue, council scope, integrity, keyboard, Scripture return, removal and accessibility passed",
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument(
        "--packet", type=Path, default=Path(".local/fathers/Empyreum-Sources.html")
    )
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=args.chromium, args=["--disable-webgl"]
        )
        for w in [320, 1200]:
            journey(browser, w, args.packet)
        browser.close()
