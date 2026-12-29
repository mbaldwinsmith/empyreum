"""J07–09/K04 · Exercise two unpacked Pages builds without touching the originals."""

import json
import os
import re
import shutil
import sys
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from core_reader import find
from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "pipeline"))
from empyreum.shelf import write_library


class Preview(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


def rollback(old, current, out):
    # Test fixture only. Simulate a newer withdrawal, then restore only old reader code.
    shutil.copytree(current, out)
    if (out / "release").exists():
        shutil.rmtree(out / "release")
    shutil.rmtree(out / "assets")
    shutil.copytree(old / "assets", out / "assets")
    home = out / "index.html"
    html = home.read_text()
    previous = (old / "index.html").read_text()
    for ext in ("js", "css"):
        pattern = r"assets/index-[\w-]+\." + ext
        html = re.sub(pattern, re.search(pattern, previous)[0], html)
    match = re.search('id="cosmos-connections">(.*?)</script>', html, re.DOTALL)
    data = json.loads(match[1])
    (removed,) = [c for c in data["items"] if c.get("code") == "M3"]
    data["items"].remove(removed)
    for c in data["items"]:
        c["see"] = [k for k in c["see"] if k != removed["id"]]
    html = html.replace(match[1], json.dumps(data).replace("<", r"\u003c"))
    assert removed["id"] not in html
    home.write_text(html)
    folder = out / "offline"
    items = json.loads(
        (folder / "index.html")
        .read_text()
        .rsplit("start(", 1)[1]
        .split(")\n</script>", 1)[0]
    )
    (folder / "song.pack").unlink()
    write_library(folder, [p for p in items if p["key"] != "song"])
    return removed["title"]


def check(pw, old, current, root, base):
    previous = old.resolve()
    recovery = root / "restored"
    title = rollback(previous, current, recovery)

    def switch(target):
        pending = root / "next"
        pending.symlink_to(target.resolve(), target_is_directory=True)
        pending.replace(root / "empyreum")

    def launch():
        return pw.chromium.launch_persistent_context(
            str(root / "profile"),
            executable_path=os.getenv("CHROMIUM"),
            args=["--disable-webgl"],
            viewport={"width": 393, "height": 840},
        )

    def open_saved(page):
        page.goto(base + "offline/read-engDRA.html#" + link.split("#")[1])
        expect(page.locator("#heading")).to_have_text("John 3")

    def book(page):
        page.goto(link)
        expect(page.locator("#position")).to_have_text("John 3:16")
        expect(page.locator("#save")).to_have_attribute("aria-pressed", "true")

    switch(previous)
    ctx = launch()
    page = ctx.new_page()
    page.set_default_timeout(10000)
    page.goto(base)
    page.locator("#readStar").click()
    find(page, "John 3:16")
    link = page.url
    page.locator("#moreTools").click()
    page.locator("#save").click()
    expect(page.locator("#save")).to_have_attribute("aria-pressed", "true")
    shelf = base + "offline/"
    page.goto(shelf)

    def edition(page):
        return page.locator('article:has(a[download="Empyreum-engDRA.html"])')

    edition(page).get_by_text("Save on this device").click()
    edition(page).get_by_text("Read saved copy").wait_for()
    ctx.close()
    ctx = launch()
    ctx.set_offline(True)
    page = ctx.new_page()
    page.set_default_timeout(12000)
    open_saved(page)
    print("Saved edition survived browser restart and offline navigation")
    ctx.set_offline(False)
    switch(current)
    book(page)
    page.goto(shelf)
    first = edition(page)
    first.get_by_text("A newer reader is available.", exact=False).wait_for()
    page.route("**/scripture/*/read.html", lambda r: r.fulfill(body="broken"))
    first.get_by_text("Update saved copy").click()
    first.get_by_text("could not be verified", exact=False).wait_for()
    page.unroute("**/scripture/*/read.html")
    open_saved(page)
    page.goto(shelf)
    first.get_by_text("Update saved copy").click()
    first.get_by_text("Saved · matches", exact=False).wait_for()
    trail = page.locator("article").last
    trail.get_by_text("Save on this device").click()
    trail.get_by_text("Read saved copy").wait_for()
    await_update = (
        "async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()}"
    )
    page.evaluate(await_update)
    page.wait_for_function(
        "navigator.serviceWorker.controller && !document.querySelector('#status').textContent.includes('Checking')"
    )
    print("Updated edition after failed replacement, bookmark retained")
    trail.get_by_text("Read saved copy").click()
    expect(page.locator("blockquote")).to_have_count(3)
    saved = page.url
    ctx.set_offline(True)
    page.wait_for_function("!navigator.onLine")
    switch(recovery)
    ctx.set_offline(False)
    page.get_by_text("Saved edition unavailable.", exact=False).wait_for()
    page.goto(shelf)
    expect(page.locator("article")).to_have_count(4)
    page.evaluate(await_update)
    book(page)
    find(page, "Benedicite", "Daniel 3:57–90")
    assert title not in page.locator("#cosmos-connections").text_content()
    ctx.set_offline(True)
    open_saved(page)
    page.goto(saved)
    expect(page.get_by_text("Open offline library")).to_be_visible()
    expect(page.locator("blockquote")).to_have_count(0)
    assert title not in page.locator("body").inner_text()
    print("Older shell, current data, saved edition, deep link and withdrawal passed")
    ctx.close()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        root = Path(tmp)
        with ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(Preview, directory=tmp)
        ) as server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                check(
                    pw,
                    Path(sys.argv[1]),
                    Path(sys.argv[2]),
                    root,
                    f"http://127.0.0.1:{server.server_port}/empyreum/",
                )
            finally:
                server.shutdown()
