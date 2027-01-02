"""Camera controls remain reachable and repeated zoom keeps the selection in view."""
from playwright.sync_api import expect


def check_red_map(browser, base):
    page = browser.new_page(viewport={"width": 1280, "height": 720}, reduced_motion="reduce")
    try:
        page.goto(base)
        selected = page.locator("#labels .highlight:visible")
        expect(selected).to_be_visible(timeout=15000)
        star = selected.get_attribute("data-id")
        assert star
        for keyboard in (False, True):
            for _ in range(10):
                if keyboard:
                    page.locator("#space").press("=")
                else:
                    page.locator("#closer").click()
            expect(selected).to_have_attribute("data-id", star)
            expect(selected).to_be_in_viewport(ratio=1)
            page.locator("#reset").click()
    finally:
        page.close()

    page = browser.new_page(viewport={"width": 568, "height": 320}, has_touch=True, is_mobile=True)
    try:
        page.goto(base)
        expect(page.locator("#labels .highlight:visible")).to_be_visible(timeout=15000)
        for selector in ("#skyNav [data-back]", "#skyNav [data-focus]", "#closer", "#farther", "#reset"):
            expect(page.locator(selector)).to_be_in_viewport(ratio=1)
    finally:
        page.close()
