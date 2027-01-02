"""Check guided discovery and public sharing against a staged release."""
import json
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from playwright.sync_api import expect


def check_epiphany(browser, base):
    web = Path(__file__).resolve().parents[1]
    origin = "https://" + (web / "CNAME").read_text().strip()
    guides = json.loads((web / "src/discovery.v1.json").read_bytes())
    for width, height in [(1366, 850), (393, 851)]:
        page = browser.new_page(viewport=dict(width=width, height=height))
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))

        def menu(name):
            if page.locator("#menu").is_visible():
                page.locator("#menu").click()
            page.locator("#" + name).click()

        def shared():
            expect(page.locator(".discovery canvas")).to_have_count(2)
            link = page.locator(".discovery input").input_value()
            assert link.startswith(origin + "/")
            return link[len(origin) + 1:]

        page.goto(base)
        if width < 500:
            page.locator("#firstVisit").click()
        else:
            menu("startHere")
        links = page.locator(".firstLight a")
        expect(links).to_have_count(len(guides))
        for link, item in zip(links.all(), guides, strict=True):
            assert link.evaluate("a=>a.href") == urljoin(base, "explore/" + item["slug"] + "/")
        links.nth(4).click()
        expect(page.locator("article li")).to_have_count(3)
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
        page.locator(".open").click()
        expect(page.locator("#panel")).to_be_visible()
        page.keyboard.press("Escape")
        menu("shareSky")
        assert shared() == guides[4]["route"]
        assert "<iframe" in page.locator(".discovery textarea").input_value()
        page.goto(base)
        page.locator("#readStar").click()
        page.locator("#passages button").first.click()
        if page.locator("#moreTools").is_visible():
            page.locator("#moreTools").click()
        page.locator("#sharePassage").click()
        target = shared()
        assert "/v/segment:" in urlsplit(target).fragment
        page.goto(base + target)
        expect(page.locator("#passages [aria-current]")).to_have_count(1)
        assert not errors, errors
        page.close()
        print("Epiphany guides, map, verse and card checks passed", width)
