"""Exercise a packaged Scripture alpha under its repository subpath."""

import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4392/empyreum/"


def find(page, query):
    page.locator("#query").fill(query)
    page.locator("#query").press("Enter")
    page.locator("#hits button").first.click()


def read(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 824})
    page.set_default_timeout(6000)
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request.url))
    at = page.locator
    page.goto(URL)
    expect(at("#editions button")).to_have_count(3)
    assert not any("/scripture/" in url for url in requests)
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    at("#library").click()
    at("#editions button").first.click()
    expect(at("#heading")).to_have_text("Genesis 1")
    expect(at("#passages")).to_contain_text("In the beginning God created")
    assert len([u for u in requests if "/scripture/" in u]) == 2
    at("#source").click()
    expect(at("#credit a")).to_have_attribute(
        "href", "https://ebible.org/bible/details.php?id=engDRA"
    )
    find(page, "John 3:16")
    expect(at("#position")).to_have_text("John 3:16")
    assert not any("search.json" in u for u in requests)
    link = page.url
    at("#save").click()
    expect(at("#feedback")).to_contain_text("saved")
    at("#edition").select_option(index=1)
    expect(at("#heading")).to_have_text("Genesis 1")
    find(page, "Genesis 31:50a")
    expect(at("#position")).to_have_text("Genesis 31:50a")
    find(page, "Proverbs 30:1")
    expect(at("[aria-current]")).to_contain_text("no running verse text")
    at("#edition").select_option(index=2)
    expect(at("#heading")).to_have_text("Genesis 1")
    find(page, "2 Maccabees 7:6")
    expect(at("#position")).to_have_text("2 Maccabees 7:6")
    expect(at("#refs")).to_be_visible()
    page.reload()
    expect(at("#position")).to_have_text("2 Maccabees 7:6")
    at("#saved").click()
    at("#panelBody button").filter(has_text="John 3:16").click()
    expect(at("#position")).to_have_text("John 3:16")
    assert page.url == link
    page.go_back()
    expect(at("#position")).to_have_text("2 Maccabees 7:6")
    page.go_forward()
    expect(at("#position")).to_have_text("John 3:16")
    at("#query").fill("whosoever believeth")
    at("#query").press("Enter")
    expect(at("#hits")).to_contain_text("John 3:16")
    assert sum("search.json" in u for u in requests) == 1
    assert not any("whosoever" in u.lower() for u in requests)
    at("#home").click()
    page.reload()
    at("#library").click()
    at("#continue").click()
    expect(at("#position")).to_have_text("John 3:16")
    assert not errors, errors
    page.close()
    print(width, "navigation, links, search, resume and bookmarks passed", link)


def ranges(browser):
    page = browser.new_page(viewport={"width": 375, "height": 810})
    at = page.locator
    page.goto(URL)
    at("#library").click()
    at("#editions button").first.click()
    at("#named summary").click()
    at("#names button").filter(has_text="Magnificat").click()
    at("#hits button").first.click()
    expect(at("#position")).to_have_text("Luke 1:46–55")
    expect(at(".in-range")).to_have_count(9)
    at("#save").click()
    expect(at("#feedback")).to_contain_text("saved")
    page.reload()
    expect(at("#position")).to_have_text("Luke 1:46–55")
    expect(at("#save")).to_have_attribute("aria-pressed", "true")
    at("#passages [aria-current] button").click()
    expect(at(".in-range")).to_have_count(0)
    find(page, "John 3:16-18")
    expect(at("#position")).to_have_text("John 3:16–18")
    at("#query").fill("Our Father")
    at("#query").press("Enter")
    expect(at("#hits button")).to_have_count(2)
    at("#clear").click()
    for index, expected in enumerate(
        ["Daniel 3:57–90", "Daniel (Greek) 3:57–90", "Daniel (Greek) 3:58–90"]
    ):
        if index:
            at("#edition").select_option(index=index)
            expect(at("#loading")).to_be_hidden()
        find(page, "Benedicite")
        expect(at("#position")).to_have_text(expected)
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
    page.close()
    print(
        "Named passages, ambiguous titles, bookmarked ranges and edition numbering passed"
    )


def recovery(browser):
    page = browser.new_page()
    page.set_default_timeout(6000)
    at = page.locator
    page.goto(URL)
    at("#library").click()
    at("#editions button").first.click()
    expect(at("#heading")).to_have_text("Genesis 1")
    page.route(
        "**/2.json",
        lambda r: r.fulfill(body='["wrong"]', content_type="application/json"),
    )
    at(".next").first.click()
    expect(at("#feedback")).to_contain_text("Unable to load")
    expect(at("#heading")).to_have_text("Genesis 1")
    page.unroute("**/2.json")
    at(".next").first.click()
    expect(at("#heading")).to_have_text("Genesis 2")
    page.route("**/search.json", lambda r: r.abort())
    at("#query").fill("grace")
    at("#query").press("Enter")
    expect(at("#loading")).to_be_hidden()
    expect(at("#feedback")).to_contain_text("Unable to load")
    expect(at("#results")).to_be_hidden()
    page.goto(page.url.split("segment:")[0] + "segment:missing")
    expect(at("#ignore")).to_be_visible()
    at("#ignore").click()
    expect(at("#heading")).to_have_text("Genesis 2")
    page.close()
    print("damaged chapter, missing search and unknown IDs passed")


def downloads(browser):
    page = browser.new_page()
    page.goto(URL)
    page.locator("#library").click()
    page.locator("#downloads summary").click()
    with TemporaryDirectory() as tmp:
        for link in page.locator("#downloads a").all():
            with page.expect_download() as download:
                link.click()
            dest = Path(tmp) / download.value.suggested_filename
            download.value.save_as(dest)
            offline = browser.new_page(offline=True)
            requests = []
            offline.on("request", lambda request: requests.append(request.url))
            offline.goto(dest.as_uri())
            expect(offline.locator("#heading")).to_have_text("Genesis 1")
            expect(offline.locator("#edition option")).to_have_count(1)
            expect(offline.locator("#refs")).to_be_hidden()
            find(offline, "Genesis 2:1")
            expect(offline.locator("#position")).to_have_text("Genesis 2:1")
            find(offline, "Benedicite")
            expect(offline.locator(".in-range").first).to_be_visible()
            assert len(requests) == 1, requests
            offline.close()
            print(dest.name, "offline passed")
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium")
    args = parser.parse_args()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=args.chromium)
        for width in (375, 320, 1200):
            read(browser, width)
        ranges(browser)
        recovery(browser)
        downloads(browser)
        browser.close()
