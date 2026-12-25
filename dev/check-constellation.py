"""Run on the packaged preview with Playwright and Chromium's software WebGL."""

import argparse
from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4392/empyreum/"


def journey(browser, width, height, full):
    page = browser.new_page(
        viewport={"width": width, "height": height},
        has_touch=width < 1000,
        reduced_motion="reduce",
    )
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    at = page.locator
    page.goto(URL)
    expect(at("#camera")).to_be_visible()
    expect(at("#workspace")).to_be_hidden()
    expect(at("#stars option")).to_have_count(73)
    assert not at("#panelBody svg").count()
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    canvas = at("#space")
    label = at("#labels .highlight").first
    expect(label).to_have_text("Genesis")
    before = label.bounding_box()
    canvas.press("ArrowRight")
    assert before != label.bounding_box()
    canvas.press("Home")
    canvas.press("+")
    assert before != label.bounding_box()
    at("#reset").click()
    page.mouse.move(width * 0.3, height * 0.4)
    page.mouse.down()
    page.mouse.move(width * 0.5, height * 0.5, steps=4)
    page.mouse.up()
    expect(at("#workspace")).to_be_hidden()
    at("#reset").click()
    at("#stars").select_option(label="Ruth")
    expect(label).to_have_text("Ruth")
    box = canvas.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    if width < 1000:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.click(x, y)
    expect(at("#heading")).to_have_text("Ruth 1")
    expect(at("#heading")).to_be_in_viewport()
    expect(at("#home")).to_be_in_viewport()
    bounds = at("#workspace").bounding_box()
    if full:
        assert bounds == dict(x=0, y=0, width=width, height=height), bounds
        expect(at("#atlas")).to_be_hidden()
    else:
        assert width * 0.4 < bounds["x"] < width * 0.8
        assert bounds["y"] > 0 and bounds["height"] < height
        expect(canvas).to_be_visible()
        assert at("#atlas").bounding_box()["width"] <= bounds["x"]
    assert at("#workspace").evaluate("el=>el.scrollWidth<=el.clientWidth")
    at("#position").click()
    expect(at("#edition")).to_be_in_viewport()
    at("#chapter").select_option(index=1)
    expect(at("#heading")).to_have_text("Ruth 2")
    at("#home").click()
    expect(at("#stars option:checked")).to_have_text("Ruth 2")
    expect(at("#stars")).to_be_focused()
    at("#readStar").click()
    expect(at("#heading")).to_be_visible()
    page.reload()
    expect(at("#heading")).to_have_text("Ruth 2")
    page.set_viewport_size({"width": 1200 if full else 390, "height": 820})
    expect(at("#home")).to_be_in_viewport()
    assert at("#atlas").is_visible() == full
    at("#home").click()
    expect(at("#space")).to_be_visible()
    assert not errors, errors
    page.close()
    print(width, height, "rotation, pick, reading, reload, resize and return passed")


def recovery(browser):
    for failure in ("module", "context", "lost"):
        page = browser.new_page()
        at = page.locator
        if failure == "module":
            page.route("**/constellation-*.js", lambda route: route.abort())
        if failure == "context":
            page.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
        page.goto(URL)
        if failure == "lost":
            expect(at("#camera")).to_be_visible()
            at("#readStar").click()
            expect(at("#heading")).to_have_text("Genesis 1")
            at("#space").evaluate(
                "e=>e.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()"
            )
            expect(at("#heading")).to_be_visible()
        expect(at("#skyState")).to_contain_text("3D is unavailable")
        at("#stars").select_option(label="Ruth")
        at("#readStar").click()
        expect(at("#heading")).to_have_text("Ruth 1")
        at("#home").click()
        at("#library").click()
        at("#editions button").last.click()
        expect(at("#edition option:checked")).to_contain_text("WEB British")
        page.close()
        print(failure, "text fallback passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=parser.parse_args().chromium,
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        )
        for size in [(390, 844, True), (844, 390, True), (768, 1024, False), (1366, 830, False)]:
            journey(browser, *size)
        recovery(browser)
        browser.close()
        software = p.chromium.launch(
            executable_path=parser.parse_args().chromium, args=["--disable-webgl"]
        )
        journey(software, 375, 820, True)
        journey(software, 1024, 768, False)
        software.close()
