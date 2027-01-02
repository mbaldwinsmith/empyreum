"""Run against a packaged preview with Python Playwright and CHROMIUM."""

import os
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import expect, sync_playwright


class OfflinePreview(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.server.disconnected.is_set():
            self.close_connection = True
            return
        if self.server.retired.is_set() and self.path.split("?")[0].endswith(
            "/offline/versions.json"
        ):
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(b'{"version":1,"packs":{}}')
            self.server.checked.set()
            return
        super().do_GET()


def check(browser, base, width, server=None):
    ctx = browser.new_context(viewport={"width": width, "height": 810})
    page = ctx.new_page()
    page.set_default_timeout(10000)
    url = urljoin(base, "offline/")
    page.goto(url)
    page.get_by_text("Storage available.", exact=False).wait_for()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert page.locator("article").count() == 5
    assert "29 addresses" in page.locator("article").nth(3).inner_text()
    assert (
        page.evaluate(
            "caches.keys().then(async k=>(await (await caches.open(k[0])).keys()).length)"
        )
        == 0
    )
    # A failed download followed by disconnection must leave a usable retry
    # on reconnect, without stale instructions or a partial saved copy.
    first = page.locator("article").first
    save = first.get_by_text("Save on this device")
    files = page.locator("a[download]:visible")
    page.route("**/john-prologue.html", lambda route: route.abort())
    save.click()
    expect(first).to_contain_text("could not be verified")
    page.unroute("**/john-prologue.html")
    ctx.set_offline(True)
    expect(save).to_be_hidden()
    expect(files).to_have_count(0)
    expect(first.get_by_text("Open online")).to_be_hidden()
    ctx.set_offline(False)
    expect(save).to_be_visible()
    expect(files).to_have_count(3)
    expect(first.get_by_text("Open online")).to_be_visible()
    expect(first).not_to_contain_text("Reconnect")
    for row in page.locator("article").all():
        row.get_by_text("Save on this device").click()
        row.get_by_text("Read saved copy").wait_for()
    page.close()
    if server:
        server.disconnected.set()
    ctx.set_offline(True)
    page = ctx.new_page()
    page.set_default_timeout(10000)
    page.goto(url)
    page.get_by_text("Offline.", exact=False).first.wait_for()
    page.locator("article").first.get_by_text("Read saved copy").click()
    assert page.locator("section button").count() == 14
    assert page.locator("audio").count() == 0
    page.locator("details summary").click()
    expect(page.locator("details")).to_contain_text("λόγος")
    page.goto(url)
    for i in range(3):
        row = page.locator("article").nth(i + 1)
        row.get_by_text("Read saved copy").click()
        page.wait_for_function("document.querySelectorAll('#book option').length>0")
        assert page.locator("#book option").count() == [73, 52, 81][i]
        if i == 0:
            # Reopen the saved edition in a new offline tab with no fragment.
            page.locator('#passages button').nth(2).click()
            if not page.locator('#save').is_visible():
                page.locator('#moreTools').click()
            page.locator('#save').click()
            expect(page.locator('#save')).to_have_attribute('aria-pressed', 'true')
            expect(page.locator('#feedback')).to_have_text('Bookmark saved.')
            address = page.url
            page.close()
            page = ctx.new_page()
            page.set_default_timeout(10000)
            page.goto(address.split('#')[0])
            expect(page.locator('#save')).to_have_attribute('aria-pressed', 'true')
            expect(page).to_have_url(address)
            row = page.locator('article').nth(i + 1)
        saved = page.url
        page.goto(url)
        page.once("dialog", lambda dialog: dialog.accept())
        row.get_by_text("Remove saved copy").click()
        expect(row).to_contain_text("No copy saved here.")
        expect(row.get_by_text("Save on this device")).to_be_hidden()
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

    if server:
        # A service worker's own requests do not always reach Playwright routing.
        server.retired.set()
        server.disconnected.clear()
    else:
        ctx.route("**/versions.json", withdraw)
    ctx.set_offline(False)
    page.get_by_text("Saved edition unavailable.", exact=False).wait_for()
    if server:
        assert server.checked.is_set()
    assert not page.locator("blockquote").count()
    if server:
        server.disconnected.set()
    ctx.set_offline(True)
    page.goto(saved)
    page.get_by_text("Saved edition unavailable.", exact=False).wait_for()
    ctx.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        for width in (320, 1200):
            if sys.argv[1] == "--site":
                handler = partial(
                    OfflinePreview, directory=str(Path(sys.argv[2]).resolve())
                )
                with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
                    server.retired = threading.Event()
                    server.disconnected = threading.Event()
                    server.checked = threading.Event()
                    threading.Thread(target=server.serve_forever, daemon=True).start()
                    try:
                        check(
                            browser,
                            f"http://127.0.0.1:{server.server_port}/empyreum/",
                            width,
                            server,
                        )
                    finally:
                        server.shutdown()
            else:
                check(browser, sys.argv[1], width)
            print(width, "offline passed", flush=True)
        browser.close()
