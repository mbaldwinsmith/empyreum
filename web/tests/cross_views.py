"""I09 companion to reading_journeys.py. Use the same staged Pages URL."""

from pathlib import Path
import json


def check(p, base):
    key = (
        json.load((Path(__file__).resolve().parents[1] / "src/early-pin.json").open())[
            "sha256"
        ]
        + ".0.1"
    )
    t = lambda s: p.get_by_text(s, exact=True).first
    q = p.locator
    click = lambda s: q("#" + s).click(timeout=8500)

    def menu(s):
        if not q("#" + s).is_visible():
            click("menu")
        click(s)

    def state():
        return [
            p.url.split("#")[-1][:13],
            q("#position").inner_text(),
            q("#byline").inner_text(),
            q("#workspace").is_visible(),
        ]

    p.goto(base + "?year&service=" + key)
    t("John 1:1–5").click()
    q("#returnYear").wait_for()
    assert state()[1] == "John 1:1–5"
    edition = q("#edition").input_value()
    start = p.url
    click("lectio")
    assert q("#quietText p").count() == 5
    print(
        "lectio",
        q("#quietTitle").inner_text(),
        q("#quietEdition").inner_text(),
        q("#quietText p").count(),
    )
    assert q("#quietTitle").inner_text() == state()[1]
    q("#quietNotes > summary").click()
    click("trailToggle")
    click("quietExit")
    assert p.url == start
    click("lectio")
    q("#quietNotes > summary").click()
    print("trail", q("#trail").inner_text()[:88])
    click("quietExit")
    assert "John 1:1" in q("#trail").inner_text()
    click("home")
    print(
        "cosmos", state(), q("#stars").evaluate("s=>s.selectedOptions[0]?.textContent")
    )
    click("rings")
    print("rings", q("#stars").evaluate("s=>s.selectedOptions[0]?.textContent"))
    assert q("#stars").evaluate("s=>s.selectedOptions[0]?.textContent") == "John 1:1–5"
    click("freeSky")
    menu("readBible")
    assert q("#edition").input_value() == edition
    assert p.url == start and q("#workspace").is_visible()
    menu("thread")
    t("Trace thread").wait_for()
    assert q(".thread + div").inner_text() == ""
    p.get_by_text("No published thread endpoint", exact=False).wait_for(timeout=3000)

    t("Trace thread").click()
    t("Copy thread link").wait_for(timeout=10000)
    url = p.url
    result = q(".thread + div").inner_text()
    assert "#t1/" in url and "Source" in result
    click("dismiss")
    assert p.url == start and q("#workspace").is_visible()
    print("close", state(), p.url == start)
    p.goto(url)
    t("Copy thread link").wait_for(timeout=12000)
    assert result == q(".thread + div").inner_text()
    q(".thread + div details summary").first.click()
    assert q(".thread + div details p").first.is_visible()
    label = q(".thread + div button").nth(1).inner_text()
    q(".thread + div button").nth(1).click()
    q("#reading").wait_for()
    p.wait_for_function("location.hash.startsWith('#v1/')")
    linked = p.url
    menu("thread")
    t("Copy thread link").wait_for(timeout=15000)
    assert (
        q(".thread select").first.evaluate("s=>s.selectedOptions[0].textContent")
        == label
    )
    q(".thread input[type=checkbox]").first.click()
    assert p.url == linked
    click("dismiss")
    assert p.url == linked
    assert q("#workspace").is_visible()


if __name__ == "__main__":
    import os, sys
    from playwright.sync_api import sync_playwright

    with sync_playwright() as pw:
        for graphics in (False, True):
            browser = pw.chromium.launch(
                executable_path=os.getenv("CHROMIUM"),
                args=(
                    ["--enable-unsafe-swiftshader"] if graphics else ["--disable-webgl"]
                ),
            )
            for width in (320, 1200):
                page = browser.new_page(viewport={"width": width, "height": 800})
                page.set_default_timeout(10000)
                check(page, sys.argv[1])
                print(
                    width,
                    "WebGL2",
                    page.evaluate(
                        "!!document.createElement('canvas').getContext('webgl2')"
                    ),
                    "passed",
                    flush=True,
                )
                page.close()
            browser.close()
