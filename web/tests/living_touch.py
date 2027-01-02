"""The compact Living Cosmos grid scrolls with one finger until zoomed in."""

from playwright.sync_api import expect


def check_touch(browser, base):
    page = browser.new_page(viewport={"width": 320, "height": 568}, is_mobile=True,
                            has_touch=True, reduced_motion="reduce")
    try:
        page.goto(base)
        q = page.locator
        q("#livingOpen:not([hidden])").wait_for(state="attached")
        q("#menu").tap()
        q("#livingOpen").tap()
        window = q(".lcWindow")
        window.wait_for()
        dialog = q("#living")
        grid = q(".lcMap")
        session = page.context.new_cdp_session(page)

        def swipe():
            window.evaluate("e => e.scrollIntoView({block:'center'})")
            rect = window.bounding_box()
            for offset in (0, 20, 50, 90, 130):
                session.send("Input.dispatchTouchEvent", {
                    "type": "touchMove" if offset else "touchStart",
                    "touchPoints": [{"x": rect["x"] + rect["width"] / 2,
                                     "y": rect["y"] + rect["height"] / 2 - 60 + offset}],
                })
            session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

        offset = "e => e.scrollTop"
        window.evaluate("e => e.scrollIntoView({block:'center'})")
        before = dialog.evaluate(offset)
        assert before > 80
        swipe()
        page.wait_for_function("n => document.querySelector('#living').scrollTop < n - 50",
                               arg=before, timeout=3000)
        expect(q(".lcCamera [data-back]")).to_be_disabled()
        q(".lcCamera [aria-label='Zoom in']").tap()
        expect(window).to_have_css("touch-action", "none")
        swipe()
        assert grid.evaluate("e => new DOMMatrix(getComputedStyle(e).transform).m42 > 50")
        q(".lcCamera").get_by_text("Reset", exact=True).first.click()
        expect(window).to_have_css("touch-action", "pan-y")
    finally:
        page.close()
