"""Run against a packaged preview with Python Playwright and CHROMIUM."""
import os
import sys
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright


def check(browser, base, width):
    ctx = browser.new_context(viewport={"width": width, "height": 810})
    page = ctx.new_page()
    page.set_default_timeout(10000)
    url = urljoin(base, "offline/")
    page.goto(url)
    page.get_by_text("Storage available.", exact=False).wait_for()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert page.locator("article").count() == 4
    assert "29 addresses" in page.locator("article").nth(2).inner_text()
    assert page.evaluate("caches.keys().then(async k=>(await (await caches.open(k[0])).keys()).length)") == 0
    for row in page.locator("article").all():
        row.get_by_text("Save on this device").click()
        row.get_by_text("Read saved copy").wait_for()
    page.close()
    ctx.set_offline(True)
    page = ctx.new_page()
    page.set_default_timeout(10000)
    page.goto(url)
    page.get_by_text("Offline.", exact=False).first.wait_for()
    for i in range(3):
        row = page.locator("article").nth(i)
        row.get_by_text("Read saved copy").click()
        page.wait_for_function("document.querySelectorAll('#book option').length>0")
        assert page.locator("#book option").count() == [73, 52, 81][i]
        saved = page.url
        page.goto(url)
        page.once("dialog", lambda dialog: dialog.accept())
        row.get_by_text("Remove saved copy").click()
        row.get_by_text("Save on this device").wait_for()
        page.goto(saved)
        page.get_by_text("Saved edition unavailable.", exact=False).wait_for()
        page.goto(url)
    row = page.locator("article").last
    row.get_by_text("Read saved copy").click()
    assert page.locator("blockquote").count() == 3
    assert "compassion" in page.locator("main").inner_text()
    assert "online only" in page.locator("main").inner_text()
    assert "eBible.org" in page.locator("footer").inner_text()
    saved = page.url
    # Simulate a release without the trail while it is still open.
    def withdraw(route):
        route.fulfill(json={"version": 1, "packs": {}})
    ctx.route("**/versions.json", withdraw)
    ctx.set_offline(False)
    page.get_by_text("Saved edition unavailable.", exact=False).wait_for()
    assert not page.locator("blockquote").count()
    ctx.set_offline(True)
    page.goto(saved)
    page.get_by_text("Saved edition unavailable.", exact=False).wait_for()
    ctx.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        for width in (320, 1200):
            check(browser, sys.argv[1], width)
            print(width, "offline passed", flush=True)
        browser.close()
