"""Browser acceptance checks. Use a local preview and temporary browser contexts."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4392/empyreum/"
SAMPLE = "#v1/edition:preview/snapshot:first-light/v/segment:floor"


def check_reading(browser, store, width, offline):
    page = browser.new_page(viewport={"width": width, "height": 820}, offline=offline)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    requests = []
    page.on("request", lambda req: requests.append(req.url.split("#")[0]))
    file = store / "Empyreum-Study.json"
    at = page.locator

    def find(q):
        at("#query").fill(q)
        at("#query").press("Enter")
        at("#hits button").first.click()

    page.goto((store / "Empyreum-Study.html").as_uri() if offline else URL)
    if not offline:
        at("#file").set_input_files(file)
    expect(at("#edition option")).to_have_count(3)
    at("#edition").select_option(index=2)
    find("2 Maccabees 7:6")
    expect(at("#refs")).to_contain_text("2")
    at("#save").click()
    expect(at("#save")).to_have_attribute("aria-pressed", "true")
    hash_value = page.url.split("#")[-1]
    assert (
        hash_value.startswith("v1/edition:eng-webbe/snapshot:")
        and hash_value.count("/") == 4
    )
    expect(at("#refs")).to_be_in_viewport()
    at("#refs").click()
    expect(at("#panelBody details")).to_have_count(2)
    at("#panelBody summary").filter(has_text="32:36").click()
    expect(at("#panelBody details[open]")).to_contain_text("inferred")
    expect(at("#panelBody details[open]")).to_contain_text("31:21 and 32:36")
    assert (
        at("#panelBody details[open] a").get_attribute("href")
        == "https://ebible.org/eng-webbe/"
    )
    assert page.evaluate("document.body.scrollWidth <= window.innerWidth")
    assert at("#panel[open]").evaluate("el => el.scrollWidth <= el.clientWidth")
    at("#panelBody details[open] button").click()
    expect(at("#position")).to_have_text("Deuteronomy 32:36")
    at("#refs").click()
    at("#panelBody summary").filter(has_text="2 Maccabees 7:6").click()
    expect(at("#panelBody details[open]")).to_contain_text("referred to by")
    page.keyboard.press("Escape")
    expect(at("#refs")).to_be_focused()
    page.go_back()
    expect(at("#position")).to_have_text("2 Maccabees 7:6")
    page.go_forward()
    expect(at("#position")).to_have_text("Deuteronomy 32:36")
    at("#saved").click()
    at("#panelBody button").filter(has_text="Larger text").click()
    at("#panelBody button").filter(has_text="2 Maccabees").click()
    expect(at("#position")).to_have_text("2 Maccabees 7:6")
    assert len(requests) == (1 if offline else 4), requests
    if not offline:
        page.context.grant_permissions(["clipboard-read", "clipboard-write"])
        at("#copy").click()
        expect(at("#feedback")).to_contain_text("copied")
        assert (
            page.evaluate("navigator.clipboard.readText()")
            == "https://mbaldwinsmith.github.io/empyreum/#" + hash_value
        )
    page.reload()
    if not offline:
        expect(at("#status")).to_contain_text("matching file")
        at("#file").set_input_files(store / "Empyreum-Readings.json")
        expect(at("#status")).to_contain_text("does not match")
        at("#file").set_input_files(file)
    expect(at("#position")).to_have_text("2 Maccabees 7:6")
    expect(at("#save")).to_have_attribute("aria-pressed", "true")
    expect(at("body")).to_have_class("large")
    at("#edition").select_option(index=1)
    find("Proverbs 22:8a")
    at("#refs").click()
    at("#panelBody summary").first.click()
    expect(at("#panelBody")).to_contain_text("Note numbering differs")
    at("#dismiss").click()
    find("Kings III 5:18")
    at("#refs").click()
    expect(at("#panelBody")).to_contain_text("Printed citations only")
    expect(at(".destinations button")).to_have_count(0)
    at("#dismiss").click()
    at("#saved").click()
    page.once("dialog", lambda d: d.accept())
    at("#panelBody button").filter(has_text="Clear local data").click()
    expect(at("#panelBody")).to_contain_text("No bookmarks")
    at("#dismiss").click()
    page.reload()
    if not offline:
        at("#file").set_input_files(file)
    expect(at("#heading")).to_contain_text("Kings III")
    at("#saved").click()
    expect(at("#panelBody")).to_contain_text("No bookmarks")
    expect(at("body")).not_to_have_class("large")
    assert not errors, errors
    page.close()
    print(width, "offline" if offline else "web", "passed")


def check_storage(browser):
    page = browser.new_page()
    page.add_init_script(
        "Object.defineProperty(window,'indexedDB',{get(){throw Error('disabled')}})"
    )
    page.goto(URL + SAMPLE)
    expect(page.locator("#position")).to_have_text("First Light 1:2")
    page.locator("#save").click()
    expect(page.locator("#feedback")).to_contain_text("session only")
    page.goto(URL + "#broken")
    expect(page.locator("#ignore")).to_be_visible()
    page.locator("#ignore").click()
    expect(page.locator("#heading")).to_have_text("First Light 1")
    page.close()

    page = browser.new_page()
    # Start over in an isolated test context with a genuine v1 DB.
    page.route(
        URL + "empty",
        lambda route: route.fulfill(
            status=200, content_type="text/html", body="<title>Migration test</title>"
        ),
    )
    page.goto(URL + "empty")
    page.evaluate(
        """key => new Promise((resolve,reject)=>{
        const remove=indexedDB.deleteDatabase('empyreum-reader')
        remove.onerror=reject
        remove.onsuccess=()=>{
            const req=indexedDB.open('empyreum-reader',1)
            req.onupgradeneeded=()=>req.result.createObjectStore('marks').put(true,key)
            req.onsuccess=()=>{req.result.close();resolve()}
            req.onerror=reject
        }
    })""",
        SAMPLE,
    )
    page.goto(URL + SAMPLE)
    expect(page.locator("#save")).to_have_attribute("aria-pressed", "true")
    page.locator("#passages button").first.click()
    page.goto(URL)
    page.locator("#library").click()
    page.locator("#sample").click()
    expect(page.locator("#position")).to_have_text("First Light 1:1")
    page.close()
    print("disabled storage, recovery, migration and last place passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", type=Path, default=Path(".local"))
    parser.add_argument("--chromium")
    args = parser.parse_args()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=args.chromium)
        for width, offline in [(375, True), (1200, False), (320, False)]:
            check_reading(browser, args.store.resolve(), width, offline)
        check_storage(browser)
        browser.close()
