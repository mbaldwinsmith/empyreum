"""Check the Christ-centred view against the complete staged catalogue."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4392/empyreum/"
AXE = Path(__file__).resolve().parents[1] / "web/node_modules/axe-core/axe.min.js"
RANGE = (
    "#v1/edition:engDRA/snapshot:2b109e276efe831d20ffb722b73b165f7ec3300b9a9d99ae110de4a0046fdd15"
    "/r/segment:584ea07ad17d42c2848bc368b87a7623/segment:8b9bb890cec74c4daa4453622c192496"
)


def journey(browser, width, graphics=True):
    page = browser.new_page(
        viewport={"width": width, "height": 840},
        has_touch=width < 600,
        reduced_motion="reduce" if width < 600 else "no-preference",
    )
    page.set_default_timeout(12000)
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: requests.append(req.url))
    at = page.locator
    if not graphics:
        page.route("**/assets/constellation-*.js", lambda route: route.abort())
    page.goto(URL + "?view=empyrean")
    page.add_script_tag(path=AXE)
    stars = at("#stars")
    profile = at("#ringProfile")
    marker = at("#labels .highlight:visible").first
    selected = "#stars option:checked"

    def audit():
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
        issues = page.evaluate("""async()=> (await axe.run(document,{
          runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}
        })).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])""")
        assert not issues, issues

    def advance():
        if not graphics:
            at("#unfold").press("Enter")
            return
        # Opening the link list changes the canvas height. Take coordinates
        # from the settled sky and verify the target before tapping.
        expect(at("#linkCount")).to_contain_text("OpenBible", timeout=12000)
        expect(marker).to_have_text(at(selected).text_content())
        x, y = (
            marker.evaluate("""e=>{const r=e.getBoundingClientRect(), f=k=>parseFloat(e.style.getPropertyValue(k));
          return [r.x+r.width/2+f('--dx'), r.y+r.height/2+f('--dy')]}""")
        )
        if width < 600:
            page.touchscreen.tap(x, y)
        else:
            page.mouse.click(x, y)

    expect(at("#rings")).to_have_attribute("aria-pressed", "true")
    expect(at("#stars option")).to_have_count(73)
    if graphics:
        expect(marker).to_have_text("Genesis")
        at("#space").press("ArrowRight")
        at("#space").press("+")
        at("#space").press("Home")
    else:
        expect(at("#skyState")).to_contain_text("3D is unavailable")
    audit()
    at("#christ").press("Enter")
    expect(at("#panelTitle")).to_have_text("The Son · Jesus Christ")
    expect(at("#panelBody")).to_contain_text("65 readings")
    at("#dismiss").click()
    expect(at("#christ")).to_be_focused()
    stars.select_option(label="Psalms")
    catholic = stars.evaluate("s=>s.selectedIndex")
    profile.select_option(index=1)
    expect(at(selected)).to_have_text("Psalms")
    assert stars.evaluate("s=>s.selectedIndex") != catholic
    at("#orderInfo").click()
    expect(at("#panelBody")).to_contain_text("Missing in this edition")
    at("#dismiss").click()
    assert not any("/scripture/" in url for url in requests)
    if not graphics:
        page.route("**/scripture/*/index.json", lambda route: route.abort(), times=1)
        advance()
        expect(at("#linkCount")).to_contain_text("Addresses unavailable")
        expect(at(selected)).to_have_text("Psalms")
    advance()
    expect(at("#unfold")).to_have_text("Verses ›")
    expect(at("#stars optgroup").first).to_have_attribute(
        "label", "Psalms 1 – Psalms 50"
    )
    stars.select_option(label="Psalms 118")
    expect(at("#skyEdition")).to_contain_text("Group 3 of 3")
    advance()
    expect(at("#unfold")).to_be_hidden()
    expect(at(selected)).to_have_text("Psalms 118:1")
    stars.select_option(label="Psalms 118:176")
    expect(at("#skyEdition")).to_contain_text("Group 3 of 3")
    if graphics:
        expect(marker).to_contain_text("Psalms 118:176")
    at("#readStar").click()
    expect(at("#position")).to_have_text("Psalms 118:176")
    at("#position").click()
    at("#profileBox > summary").click()
    canon = at("#profiles select").first
    expect(canon).to_have_value(profile.input_value())
    canon.select_option(index=0)
    expect(profile).to_have_value(canon.input_value())
    at("#edition").select_option(index=1)
    expect(at("#heading")).to_have_text("Genesis 1")
    at("#home").click()
    at("#level").select_option(index=0)
    expect(at("#stars option")).to_have_count(52)
    ezra = at("#stars option[value$='/EZR']")
    expect(ezra).to_have_count(1)
    stars.select_option(value=ezra.get_attribute("value"))
    at("#unfold").press("Enter")
    expect(at("#unfold")).to_have_text("Verses ›")
    stars.select_option(index=10)
    at("#readStar").click()
    expect(at("#position")).to_contain_text("11")
    expect(at("#profiles select").nth(1).locator("option:checked")).to_have_text(
        "Nehemiah"
    )
    at("#position").click()
    at("#edition").select_option(index=2)
    expect(at("#heading")).to_have_text("Genesis 1")
    at("#home").click()
    at("#level").select_option(index=0)
    expect(at("#stars option")).to_have_count(81)
    expect(at("#stars optgroup[label='Outside profile'] option")).to_have_count(8)
    at("#stars").select_option(
        value=at("#stars optgroup option").first.get_attribute("value")
    )
    expect(at("#skyEdition")).to_contain_text("Outside profile")
    audit()
    at("#freeSky").click()
    at("#layer").select_option("figures")
    at("#rings").click()
    expect(at("#level")).to_be_visible()
    expect(at("#starFilter")).to_be_hidden()
    expect(at("#stars option")).to_have_count(81)
    page.goto(URL + "?view=empyrean" + RANGE)
    expect(at("#position")).to_contain_text("Psalms 50:3–21")
    at("#home").click()
    for i in range(8):
        at("#freeSky").press("Enter")
        expect(at(selected)).to_have_text("Psalms 50:3")
        at("#rings").press("Enter")
        profile.select_option(index=i % 2)
        expect(at(selected)).to_have_text("Psalms 50:3")
    at("#level").select_option(index=0)
    at("#unfold").press("Enter")
    at("#unfold").press("Enter")
    at("#readStar").press("Enter")
    expect(at("#position")).to_have_text("Psalms 50:3–21")
    assert page.url.endswith(RANGE), page.url
    assert not errors, errors
    page.close()
    print(
        width,
        graphics,
        "rings, profiles, centre, groups, accessibility and exact range passed",
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    binary = parser.parse_args().chromium
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=binary, args=["--disable-webgl"])
        journey(browser, 320)
        journey(browser, 390, False)
        browser.close()
        browser = p.chromium.launch(
            executable_path=binary,
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-unsafe-swiftshader",
            ],
        )
        journey(browser, 1366)
        browser.close()
