"""Exercise the local packaged Scripture preview with Playwright and axe-core."""

import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4392/empyreum/"
AXE = Path(__file__).resolve().parents[1] / "web/node_modules/axe-core/axe.min.js"


def journey(browser, mode):
    keyboard = mode == "keyboard"
    phone = mode == "tap"
    page = browser.new_page(
        viewport={"width": 320 if phone else 1250, "height": 800},
        has_touch=phone,
        reduced_motion="reduce" if mode != "mouse" else "no-preference",
    )
    at = page.locator
    press = page.keyboard.press
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL)
    page.add_script_tag(path=AXE)

    def audit(name):
        problems = page.evaluate("""async()=> (await axe.run(document,{
        runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}
        })).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])])""")
        if problems:
            print(name, problems)
            errors.extend(problems)
        assert page.evaluate("document.body.scrollWidth <= innerWidth")

    def activate(selector):
        target = at(selector).first
        expect(target).to_be_visible()
        if keyboard:
            for _ in range(40):
                if target.evaluate("e=>e===document.activeElement"):
                    break
                press("Tab")
            expect(target).to_be_focused()
            expect(target).to_be_in_viewport()
            assert target.evaluate(
                "e=>e.matches(':focus-visible') && getComputedStyle(e).outlineStyle!=='none'"
            )
            press("Enter")
        elif phone:
            box = target.bounding_box()
            assert box["height"] >= 44 and box["width"] >= 44, (selector, box)
            target.tap()
        else:
            target.click()

    expect(at("#skyFind")).to_be_visible()
    audit("sky")
    activate("#thread")
    expect(at(".thread + div details").first).to_be_visible(timeout=12000)
    audit("Golden Thread")
    press("Escape")
    expect(at("#thread")).to_be_focused()
    activate("#skyFind")
    q = at("#panelBody input")
    expect(q).to_be_focused()
    if keyboard:
        page.keyboard.type("Daniel 3:58")
    else:
        q.fill("Daniel 3:58")
    press("Enter")
    expect(at(".skyResults button").first).to_be_visible()
    audit("search")
    activate(".skyResults button")
    expect(at("#position")).to_contain_text("Daniel 3:58")
    if keyboard:
        press("Escape")
        expect(at("#stars")).to_be_focused()
        activate("#readStar")
        expect(at("#workspace")).to_be_visible()
    audit("verse")
    if keyboard:
        activate(".skipTools")
        expect(at("#position")).to_be_focused()
    activate("#refs")
    expect(at("#panelBody")).to_contain_text("Brenton")
    audit("references")
    activate('#panelBody button:has-text("Brenton")')
    expect(at("#position")).to_contain_text("3:59")
    selected = page.url
    if keyboard:
        activate(".skipTools")
        expect(at("#position")).to_be_focused()
    activate("#lectio")
    expect(at("#quietText")).to_contain_text("angels")
    audit("lectio")
    activate("#quietExit")
    assert page.url == selected
    if keyboard:
        expect(at("#lectio")).to_be_focused()
        press("Escape")
    else:
        activate("#home")
    expect(at("#stars")).to_be_visible()
    print(mode, "finished", len(errors), "issues")
    page.close()
    return errors


def recovery(browser):
    page = browser.new_page()
    at = page.locator
    page.route("**/scripture/*/index.json", lambda r: r.abort(), times=1)
    page.goto(URL)
    at("#readStar").click()
    expect(at("#status")).to_contain_text("Unable")
    at("#closeLibrary").click()
    at("#readStar").click()
    expect(at("#heading")).to_contain_text("Genesis 1")
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    with sync_playwright() as driver:
        browser = driver.chromium.launch(
            executable_path=parser.parse_args().chromium, args=["--disable-webgl"]
        )
        failures = []
        for mode in ("mouse", "tap", "keyboard"):
            failures.extend(journey(browser, mode))
        recovery(browser)
        browser.close()
        assert not failures
