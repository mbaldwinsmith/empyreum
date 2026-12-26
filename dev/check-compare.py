"""Run on a freshly packaged preview. No external requests or real submissions."""

import argparse
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4392/empyreum/"
AXE = Path(__file__).resolve().parents[1] / "web/node_modules/axe-core/axe.min.js"


def check(browser, width):
    context = browser.new_context(
        viewport={"width": width, "height": 820}, reduced_motion="reduce"
    )
    page = context.new_page()
    page.set_default_timeout(6500)
    errors, requests = [], []
    context.route("https://**/*", lambda route: route.fulfill(body="Local test stub"))
    page.on("pageerror", lambda error: errors.append(str(error)))
    context.on("request", lambda request: requests.append(request.url))
    page.goto(URL)
    page.add_script_tag(path=AXE)
    at = page.locator

    def audit():
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
        assert at("dialog[open]").evaluate("d=>d.scrollWidth<=d.clientWidth")
        violations = page.evaluate("""async()=> (await axe.run(document,{
        runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}
        })).violations.map(v=>[v.id,v.nodes.slice(0,2).map(n=>n.target)])""")
        assert not violations, violations

    def find(query):
        at("#query").fill(query)
        at("#query").press("Enter")
        at("#hits button").first.click()
        expect(at("#loading")).to_be_hidden()

    def choose(index):
        at("#compare").click()
        at(".pairControls select").select_option(str(index))
        expect(at(".pair").first).to_be_visible()

    def close():
        page.keyboard.press("Escape")
        expect(at("#compare")).to_be_focused()

    at("#library").click()
    at("#editions button").first.click()
    find("Miserere")
    expect(at("#position")).to_have_text("Psalms 50")
    expect(at("#numbering")).to_contain_text("51")
    choose(2)
    expect(at(".pair")).to_have_count(21)
    expect(at(".pair").first).to_contain_text("No numbered counterpart")
    expect(at(".pair").nth(2)).to_contain_text("Psalms 51:1")
    expect(at(".pair").last).to_contain_text("Psalms 51:19")
    assert not any("search.json" in u for u in requests)
    print(width, "Miserere loaded")
    audit()
    at(".pair").nth(2).locator("button").nth(1).click()
    expect(at("#position")).to_have_text("Psalms 51:1")
    choose(0)
    expect(at(".pair")).to_contain_text("Psalms 50:3")
    close()
    find("Psalms 115:1")
    choose(0)
    expect(at(".pair")).to_contain_text("Psalms 113:9–10")
    close()
    find("John 6:51")
    choose(0)
    expect(at(".pair")).to_contain_text("John 6:51–52")
    at(".pairControls select").select_option("1")
    expect(at(".comparison [role=status]")).to_contain_text("missing")
    close()
    find("John 3:16")
    choose(0)
    expect(at(".pair")).to_contain_text("Awaiting alignment")
    expect(at(".pair button")).to_have_count(1)
    at(".comparison summary").first.click()
    at("select[aria-label='Other chapter']").select_option(label="3")
    at(".comparison button").filter(has_text="Read alongside").click()
    expect(at(".comparison [role=status]")).to_contain_text("Manual comparison")
    close()
    at("#profileBox > summary").click()
    profile, book = at("#profiles select").all()
    profile.select_option("oleb")
    book.select_option(label="2 Esdras")
    expect(at("#profiles button").first).to_contain_text("Ezra 1")
    profile.select_option("catholic")
    book.select_option(label="Daniel")
    expect(at("#profiles")).to_contain_text("shorter Daniel")
    at("#profiles button").first.click()
    expect(at("#position")).to_have_text("Daniel (Greek) 1")
    find("Benedicite")
    choose(0)
    expect(at(".pair").first).to_contain_text("Daniel 3:57")
    expect(at(".pair").nth(2)).to_contain_text("Daniel 3:58")
    expect(at(".pair").nth(3)).to_contain_text("Awaiting alignment")
    close()
    at("#home").click()
    at("#thread").click()
    expect(at(".trails section")).to_have_count(12)
    at(".trails > details > summary").nth(1).click()
    card = at(".trails section").nth(7)
    card.locator(".correction summary").click()
    card.locator("textarea").fill("Compare the parallel in the psalm.")
    preview = card.locator("pre").inner_text()
    assert "B3" in preview and "65996d9b01a9" in preview and "crowd" in preview
    assert "Daniel" not in preview and "John 3" not in preview and "#t1/" not in preview
    assert not any(u.startswith("https:") for u in requests)
    audit()
    with context.expect_page() as popup:
        card.get_by_text("Continue to GitHub", exact=False).click()
    popup.value.wait_for_load_state()
    assert parse_qs(urlparse(popup.value.url).query)["body"] == [preview]
    popup.value.close()
    card.locator("button").first.click()
    expect(at("#position")).to_have_text("John 6:30–35")
    at("#refs").click()
    expect(at(".trails")).to_contain_text("crowd")
    assert not errors, errors
    print(width, "profiles, splits, manual reading, trails, privacy and axe passed")
    context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    with sync_playwright() as runner:
        browser = runner.chromium.launch(executable_path=parser.parse_args().chromium)
        for width in (320, 1280):
            check(browser, width)
        browser.close()
