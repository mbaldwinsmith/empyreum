"""Exercise H14 against the public packet, the text fallback and a damaged response."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4392/empyreum/"
VERSE = URL + "?view=citations&q=John%201%3A1"
AXE = Path(__file__).resolve().parents[1] / "web/node_modules/axe-core/axe.min.js"


def journey(browser, width, fallback=False):
    page = browser.new_page(
        viewport={"width": width, "height": 800},
        has_touch=width < 600,
        reduced_motion="reduce",
    )
    at = page.locator
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda req: requests.append(req.url))
    page.set_default_timeout(8500)
    if fallback:
        page.route("**/constellation-*.js", lambda r: r.abort())
    page.goto(VERSE)
    page.add_script_tag(path=AXE)

    def audit():
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
        issues = page.evaluate("""async()=> (await axe.run(document,{
            runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}
        })).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])""")
        assert not issues, issues

    count, edges, search = at("#linkCount"), at("#related button"), at("#starFilter")
    expect(count).to_contain_text("1–8 / 35")
    expect(at("#skyEdition")).to_have_text("100 entries")
    if fallback:
        expect(at("#skyState")).to_contain_text("3D is unavailable")
    else:
        star = at("#labels .neighbour:visible").first
        expect(star).to_be_visible()
        n = int(star.inner_text().split(" · ")[0])
        expected = edges.nth(n - 1).inner_text().split(" · ", 1)[1].split(" × ")[0]
        box = star.bounding_box()
        point = (box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        if width < 600:
            page.touchscreen.tap(*point)
        else:
            page.mouse.click(*point)
        expect(at(".reception h3").first).to_have_text(expected)
        at("#dismiss").click()
    audit()
    edges.filter(has_text="Augustine of Hippo × 12").press("Enter")
    expect(at(".reception article")).to_have_count(12)
    at(".reception .correction summary").first.click()
    expect(at(".reception .correction pre")).to_contain_text("dac17c0e0be7")
    audit()
    at(".reception article button").filter(has_text="WEB British").first.click()
    expect(at("#position")).to_have_text("John 1:1")
    at("#home").click()
    expect(search).to_have_value("John 1:1")
    at("#nextLinks").press("Enter")
    expect(count).to_contain_text("9–16")
    at("#prevLinks").press("Enter")
    edges.first.click()
    at(".reception button").filter(has_text="All addresses").click()
    expect(at("#stars option")).to_have_count(349)
    expect(at("#related button:focus")).to_contain_text("John 1:1")
    at("#related button:focus").press("Enter")
    at(".reception button").filter(has_text="All at John 1:1").click()
    expect(count).to_contain_text("1–8 / 35")
    search.fill("#45943")
    edges.first.click()
    expect(at(".reception article p")).to_have_text("Work unconfirmed")
    at("#dismiss").click()
    search.fill("Daniel 13:1")
    expect(at("#stars option:checked")).to_contain_text("Index only")
    at("#readStar").click()
    expect(at(".reception article")).to_have_count(3)
    expect(at(".reception article button")).to_have_count(0)
    expect(at(".reception article a")).to_have_count(3)
    at("#dismiss").click()
    search.fill("no such source xyz")
    expect(at("#readStar")).to_be_disabled()
    expect(edges).to_have_count(0)
    at("#layer").select_option("documents")
    expect(at("#stars option")).to_have_count(9)
    at("#stars").select_option(label="Councils")
    expect(count).to_contain_text("1–8 / 15")
    at("#nextLinks").press("Enter")
    edges.filter(has_text="Nicaea II · The Decree").click()
    expect(at(".reception article a")).to_have_attribute(
        "href", "https://ccel.org/ccel/schaff/npnf214/npnf214.xvi.xii.html"
    )
    audit()
    at("#dismiss").click()
    at("#layer").select_option("scripture")
    expect(at("#direction")).to_be_visible()
    at("#library").click()
    at("#sourceIndex").click()
    at(".reception input").fill("#27944")
    at(".reception article button").filter(has_text="Show in sky").press("Enter")
    expect(at("#related button:focus")).to_contain_text(
        "Council of Ephesus ((as quoted by Aquinas"
    )
    at("#related button:focus").press("Enter")
    expect(at(".reception article small").first).to_contain_text("27944")
    at("#dismiss").click()
    assert len([url for url in requests if "reception-" in url]) == 1
    assert not errors, errors
    page.close()
    print(
        width,
        "text" if fallback else "3D",
        "source navigation and accessibility passed",
    )


def isolation(browser):
    page = browser.new_page()
    at = page.locator
    page.goto(URL + "?sources=local")
    expect(at(".sourceFile")).to_be_visible()
    expect(at("#layer option[value=citations]")).to_have_count(0)
    page.route(
        "**/reception-*.json", lambda r: r.fulfill(status=200, body="{}"), times=1
    )
    page.goto(VERSE)
    expect(at("#linkCount")).to_contain_text("could not be verified")
    expect(at("#stars option")).to_have_count(0)
    at("#readStar").click()
    expect(at("#skyEdition")).to_have_text("100 entries")
    page.goto(URL)
    with page.expect_request("**/reception-*.json"):
        at("#layer").select_option("citations")
    at("#layer").select_option("figures")
    expect(at("#stars")).to_have_value("father")
    at("#readStar").click()
    expect(at("#panelTitle")).to_contain_text("Father")
    page.close()
    print("private packet, failed verification, retry and layer switch passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    args = parser.parse_args()
    with sync_playwright() as pw:
        for width, flags in [
            (
                1200,
                [
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-unsafe-swiftshader",
                ],
            ),
            (320, ["--disable-webgl"]),
        ]:
            browser = pw.chromium.launch(executable_path=args.chromium, args=flags)
            journey(browser, width)
            if width == 320:
                journey(browser, width, True)
                isolation(browser)
            browser.close()
