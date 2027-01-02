"""Regression for multi-tab study saves, backup export and edition guidance."""

import os
import sys

from core_reader import find
from playwright.sync_api import expect, sync_playwright

url = sys.argv[1]
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM"), args=["--disable-webgl"]
    )
    for w in (1366, 360):
        c = b.new_context(viewport={"width": w, "height": 820}, has_touch=w < 400)

        def open_page(query, context=c):
            p = context.new_page()
            p.set_default_timeout(12000)
            p.goto(url)
            p.locator("#readStar").click()
            find(p, query)
            if not p.locator("#saved").is_visible():
                p.locator("#moreTools").click()
            p.locator("#saved").click()
            p.locator("textarea:visible").wait_for()
            return p

        a = open_page("John 3:16")
        bb = open_page("John 1:1")

        def save(p, s):
            p.locator("textarea:visible").fill(s)
            p.get_by_role("button", name="Save note", exact=True).click()
            p.get_by_text(
                "Note saved on this device." if s else "Note removed.", exact=True
            ).wait_for()

        save(a, "A")
        save(bb, "B")
        p = open_page("John 3:16")
        expect(p.locator("textarea:visible")).to_have_value("A")
        expect(p.get_by_text("Notes · 2", exact=True)).to_be_visible()

        def backup(page):
            page.get_by_text("Saved connections and backup", exact=True).click()
            return page.locator("details").filter(has_text="Export study backup").last

        def export(page):
            import json

            with page.expect_download() as download:
                page.get_by_text("Export study backup", exact=True).click()
            return json.loads(download.value.path().read_text())

        one = backup(a)
        two = backup(bb)
        one.locator("input[type=checkbox]").nth(0).check()
        two.locator("input[type=checkbox]").nth(1).check()
        data = export(a)
        assert len(data["paths"]) == 2 and sorted(dict(data["notes"]).values()) == [
            "A",
            "B",
        ]
        save(a, "")
        save(bb, "Updated")
        backup(a).locator("input[type=checkbox]").nth(0).uncheck()
        data = export(a)
        assert len(data["paths"]) == 1 and list(dict(data["notes"]).values()) == [
            "Updated"
        ]
        p.keyboard.press("Escape")
        original = p.url
        p.locator("#catena").click()
        expect(p.locator("#leaf h2")).to_have_text("John 3:16")
        expect(p.locator("#witnesses")).to_contain_text(
            "Checked against WEB British · comparison · John 3:16"
        )
        expect(p.locator("#witnesses")).to_contain_text("No reviewed parallel")
        p.keyboard.press("Escape")
        expect(p).to_have_url(original)
        print(w, "Interleaved notes, connections, export and edition guidance passed")
        c.close()
    b.close()
