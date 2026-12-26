"""Exercise the layers, evidence and adjacent-book readings in the packaged preview."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4392/empyreum/"
AXE = Path(__file__).resolve().parents[1] / "web/node_modules/axe-core/axe.min.js"


def journey(browser, width):
    page = browser.new_page(
        viewport={"width": width, "height": 820}, reduced_motion="reduce"
    )
    at = page.locator
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL)
    page.add_script_tag(path=AXE)
    page.set_default_timeout(7000)

    def audit():
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
        issues = page.evaluate("""async()=> (await axe.run(document,{
        runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}
        })).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])""")
        assert not issues, issues

    layer = at("#layer")
    stars = at("#stars")
    layer.select_option("figures")
    expect(stars).to_have_value("father")
    expect(at("#related")).to_contain_text("Matthew 28:19")
    at("#nextLinks").click()
    expect(at("#linkCount")).to_contain_text("9–16")
    at("#prevLinks").click()
    at("#related button").filter(has_text="Matthew 28:19").first.press("Enter")
    expect(at("#panelBody")).to_contain_text("the Father")
    at("#panelBody .sourceRow button").first.click()
    expect(at("#position")).to_have_text("Matthew 28:19")
    at("#refs").click()
    expect(at("#panelBody")).to_contain_text("The Son")
    at("#panelBody button").filter(has_text="The Holy Spirit").click()
    expect(stars).to_have_value("spirit")
    at("#starFilter").fill("Mary")
    stars.select_option("mary")
    expect(at("#related")).to_contain_text("Acts 1:14")
    expect(at("#related")).not_to_contain_text("John 20:1")
    audit()
    at("#readStar").click()
    expect(at("#panelBody")).to_contain_text("Mary the mother of Jesus")
    audit()
    at("#dismiss").click()
    at("#starFilter").fill("unknown")
    expect(stars).to_be_disabled()
    expect(at("#related")).to_be_hidden()
    layer.select_option("phrases")
    stars.select_option("furnace")
    expect(at("#related")).to_contain_text("3 Maccabees 6:6")
    expect(at("#related")).to_contain_text("Daniel (Greek) 3:50")
    stars.select_option("bones")
    expect(at("#related")).to_contain_text("4 Maccabees 18:17")
    layer.select_option("worship")
    expect(at("#related")).to_contain_text("Matthew 6:9")
    layer.select_option("tradition")
    expect(at("#labels .highlight").first).to_contain_text("prologue")
    if width == 320:
        assert at("#labels .highlight").first.evaluate("""label=>{
          const controls=document.querySelector('#camera').getBoundingClientRect()
          const box=label.getBoundingClientRect()
          return box.left>=0 && box.right<=innerWidth &&
            (box.right<=controls.left || box.bottom<=controls.top || box.top>=controls.bottom)
        }""")
    layer.select_option("fathers")
    stars.select_option("W3")
    at("#readStar").click()
    expect(at("#panelBody")).to_contain_text("Transmitted attribution")
    at("#dismiss").click()
    at("#thread").click()
    at(".trailFilters select").first.select_option("John Chrysostom")
    expect(at(".trails [role=status]")).to_contain_text("3 of 12")
    at(".trails > details > summary").first.click()
    expect(at(".trails")).to_contain_text("Step 1 hidden")
    at(".trailFilters select").nth(2).select_option("Orthodox")
    expect(at(".trails [role=status]")).to_contain_text("0 of 12")
    at(".trailFilters button").click()
    expect(at(".trails [role=status]")).to_contain_text("12 of 12")
    at("#dismiss").click()
    layer.select_option("figures")
    stars.select_option("mary")
    at("#related button").filter(has_text="Acts 1:14 · WEB").click()
    at("#panelBody .sourceRow button").first.click()
    expect(at("#position")).to_have_text("Acts 1:14")
    at("#home").click()
    layer.select_option("scripture")
    at("#level").select_option(index=0)
    stars.select_option(label="Numbers")
    at("#level").select_option(index=1)
    stars.select_option(label="Numbers 3")
    at("#level").select_option(index=2)
    stars.select_option(label="Numbers 3:1")
    at("#direction").select_option("out")
    expect(at("#linkCount")).to_contain_text("OpenBible")

    at("#related button").filter(has_text="Leviticus 27:34").click()
    row = at(".sourceRow").filter(has_text="Lev.27.34–Num.1.1")
    expect(row).to_contain_text("Leviticus 27:34")
    row.get_by_role("button", name="Numbers 1:1", exact=True).click()
    expect(at("#position")).to_have_text("Numbers 1:1")
    at("#home").click()
    at("#direction").select_option("in")
    expect(at("#linkCount")).to_contain_text("OpenBible")
    for _ in range(12):
        if at("#related button").filter(has_text="Numbers 3:1 ·").count():
            break
        at("#nextLinks").click()
    at("#related button").filter(has_text="Numbers 3:1 ·").click()
    expect(at(".sourceRow").filter(has_text="Lev.27.34–Num.1.1")).to_contain_text(
        "Source line 30650"
    )
    at("#dismiss").click()
    assert not errors, errors
    page.close()
    print(width, "figures, reverse, language, guides, range and access passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=parser.parse_args().chromium, args=["--disable-webgl"]
        )
        for width in (1366, 320):
            journey(browser, width)
        browser.close()
