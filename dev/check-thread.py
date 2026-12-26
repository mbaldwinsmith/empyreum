"""Exercise the staged Golden Thread against the actual public projection."""

import argparse
import re

from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4392/empyreum/"


def check(browser, width):
    page = browser.new_page(
        viewport={"width": width, "height": 800}, reduced_motion="reduce"
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL)
    at = page.locator
    at("#thread").click()
    result = at(".thread + div")
    expect(page.locator(".thread + div > details").first).to_be_visible(timeout=12000)
    route = page.url
    assert "#t1/" in route
    expect(page.locator(".thread + div > details")).to_have_count(2)
    print(width, result.inner_text()[:275], route)
    assert at("dialog[open]").evaluate("e=>e.scrollWidth<=e.clientWidth")
    page.locator(".thread + div > details > summary").first.click()
    expect(result.locator("a").first).to_have_attribute(
        "href", re.compile("https://.*")
    )
    page.locator(".thread + div > button").last.click()
    expect(at("#workspace")).to_be_visible()
    assert "#v1/" in page.url
    page.go_back()
    expect(page.locator(".thread + div > details").first).to_be_visible()
    assert page.url == route
    page.reload()
    expect(page.locator(".thread + div > details").first).to_be_visible()
    for box in at(".thread input[type=checkbox]").all():
        box.uncheck()
    at(".thread button").click()
    expect(result).to_contain_text("No route")
    start, end = at(".thread select").all()
    end.select_option(start.input_value())
    at(".thread button").click()
    expect(result).to_contain_text("Same verse")
    at(".thread input[type=search]").first.fill("no such book")
    at(".thread button").click()
    expect(result).to_contain_text("Choose two")
    page.goto(route + "1")
    expect(result).to_contain_text("unavailable")
    page.goto(route.replace("#t1/", "#t1/invalid"))
    expect(result).to_contain_text("unavailable")
    page.keyboard.press("Escape")
    expect(at("#thread")).to_be_focused()
    assert page.url == URL and not errors, errors
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    with sync_playwright() as driver:
        browser = driver.chromium.launch(
            executable_path=parser.parse_args().chromium,
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-unsafe-swiftshader",
            ],
        )
        for size in (1366, 320):
            check(browser, size)
        browser.close()
