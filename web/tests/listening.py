"""Exercise a saved listening pack across Chromium restarts and catalogue updates."""

import hashlib
import json
import os
import shutil
import sys
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


class Server(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.server.disconnected.is_set():
            self.close_connection = True
            return
        super().do_GET()

    def log_message(self, *args):
        pass


def revise(home, item):
    # Simulate a new, verified presentation revision of the same transcript.
    path = home / (item["key"] + ".html")
    old = item["sha"]
    page = path.read_bytes().replace(b"</title>", b" (updated)</title>")
    path.write_bytes(page)
    new = hashlib.sha256(page).hexdigest()
    for name in ("worker.js", "index.html", "versions.json"):
        p = home / name
        p.write_text(
            p.read_text().replace(old, new).replace(str(item["size"]), str(len(page)))
        )
    return new


def check(pw, site, width):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        home = root / "public/empyreum/offline"
        shutil.copytree(site / "offline", home)
        packs = json.loads(
            (home / "index.html")
            .read_text()
            .rsplit("start(", 1)[1]
            .split(")\n</script>", 1)[0]
        )
        (item,) = [p for p in packs if p.get("listening")]
        with ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(Server, directory=str(root / "public"))
        ) as server:
            server.disconnected = threading.Event()
            threading.Thread(target=server.serve_forever, daemon=True).start()
            url = f"http://127.0.0.1:{server.server_port}/empyreum/offline/"
            errors = []

            def start(offline):
                ctx = pw.chromium.launch_persistent_context(
                    str(root / "profile"),
                    executable_path=os.environ.get("CHROMIUM"),
                    viewport={"width": width, "height": 720},
                    offline=offline,
                    args=["--disable-webgl"],
                )
                page = ctx.pages[0]
                page.set_default_timeout(10000)
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.goto(url)
                return ctx, page, page.locator("article").filter(has_text=item["title"])

            ctx, page, row = start(False)
            online = row.get_by_text("Open online")
            expect(online).to_be_visible()
            ctx.set_offline(True)
            expect(online).to_be_hidden()
            ctx.set_offline(False)
            expect(online).to_be_visible()
            row.get_by_text("Save on this device").click()
            row.get_by_text("Read saved copy").click()
            expect(page.locator("section button")).to_have_count(14)
            assert page.locator("audio").evaluate("a=>a.paused && !a.autoplay")
            page.locator("section button").last.click()
            expect(page.locator("#resume")).to_be_visible()
            ctx.close()
            server.disconnected.set()
            ctx, page, row = start(True)
            row.get_by_text("Read saved copy").click()
            saved = page.url
            expect(page.locator("section button").last).to_have_attribute(
                "aria-pressed", "true"
            )
            page.locator("#resume").click()
            expect(page.locator("section button").last).to_be_focused()
            page.locator("details summary").click()
            expect(page.locator("details")).to_contain_text(
                "nominative singular masculine"
            )
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            audio = page.locator("audio")
            page.wait_for_function("document.querySelector('audio').duration>80")
            audio.focus()
            page.keyboard.press("Space")
            page.wait_for_function("document.querySelector('audio').currentTime>.1")
            page.keyboard.press("Space")
            page.wait_for_function("document.querySelector('audio').paused")
            audio.evaluate("a=>{a.src='data:audio/mpeg;base64,AA==';a.load()}")
            expect(page.locator("#error")).to_be_visible()
            expect(page.locator("section button")).to_have_count(14)
            new = revise(home, item)
            server.disconnected.clear()
            ctx.set_offline(False)
            page.wait_for_url(saved)
            page.goto(url)
            page.evaluate(
                "async ()=>{const r=await navigator.serviceWorker.ready; await r.update()}"
            )
            page.wait_for_function(
                """async expected=>(await (await fetch('worker.js')).text()).includes(expected)""",
                arg=new,
            )
            page.reload()
            row.get_by_role("button", name="Save on this device").or_(
                row.get_by_role("button", name="Update saved copy")
            ).click()
            row.get_by_text("Read saved copy").click()
            expect(page).to_have_title(item["title"] + " · Empyreum (updated)")
            expect(page.locator("#resume")).to_be_visible()
            page.goto(url)
            page.once("dialog", lambda d: d.accept())
            row.get_by_text("Remove saved copy").click()
            row.get_by_text("Save on this device").wait_for()
            ctx.set_offline(True)
            page.goto(saved)
            page.get_by_text("Saved edition unavailable.", exact=False).wait_for()
            assert not errors, errors
            ctx.close()
            server.shutdown()
            print(
                width,
                "saved, restarted offline, studied, played, paused, failed safely, updated and removed",
                flush=True,
            )


if __name__ == "__main__":
    with sync_playwright() as pw:
        for width in (320, 393, 1366):
            check(pw, Path(sys.argv[1]), width)
