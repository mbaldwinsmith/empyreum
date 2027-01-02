"""Reader history, keyboard ownership and search on the packaged website."""
from playwright.sync_api import expect


def check_red_hat(browser, base):
    page = browser.new_page(viewport={"width": 1280, "height": 720}, reduced_motion="reduce")
    page.set_default_timeout(15000)
    q = page.locator
    try:
        page.goto(base)
        expect(q("#livingOpen")).to_be_visible(timeout=15000)
        q("#livingOpen").focus()
        page.keyboard.press("Control+k")
        expect(q(".universalSearch input")).to_be_focused()
        page.keyboard.press("Escape")
        expect(q("#livingOpen")).to_be_focused()

        q("#livingOpen").click()
        card = q(".lcStar").filter(has_text="The Eucharist").first
        card.press("Enter")
        expect(q(".lcStory h2")).to_have_text("The Eucharist")
        page.keyboard.press("Escape")
        expect(card).to_be_focused()
        q(".lcStar").filter(has_text="Genesis 14:18").first.click()
        expect(q("#position")).to_contain_text("Genesis 14:18", timeout=15000)
        origin = page.url
        page.go_back()
        expect(q("#living")).to_be_visible()
        page.go_forward()
        expect(page).to_have_url(origin)
        expect(q("#living")).to_be_hidden()
        expect(q("#position")).to_contain_text("Genesis 14:18")
        q("#compare").click()
        page.keyboard.press("Escape")

        if not q("#query").is_visible():
            q("#position").click()
        field = q("#query")
        field.fill("Jude 5")
        field.press("Enter")
        expect(q("#hits button").first).to_contain_text("Jude 1:5", timeout=15000)
        field.fill("John 3:18-16")
        expect(q("#hits button")).to_have_count(0)
        expect(q("#results")).to_be_hidden()
        field.press("Enter")
        expect(q("#count")).to_contain_text("Check the range")
        field.fill("John 3:16‑18")
        field.press("Enter")
        expect(q("#hits button").first).to_contain_text("John 3:16–18", timeout=15000)
        q("#hits button").first.click()
        q("#skyFind").click()
        search = q(".universalSearch input")
        search.fill("John 3:16-999")
        search.press("Enter")
        expect(q("#panelBody")).to_contain_text("Check the range", timeout=15000)
    finally:
        page.close()

    for width, height in [(1280, 720), (320, 568), (568, 320)]:
        page = browser.new_page(viewport={"width": width, "height": height},
                                is_mobile=width < 600, has_touch=width < 600)
        q = page.locator
        try:
            page.goto(base)
            q("#readStar").click()
            expect(q("#position")).to_contain_text("Genesis 1", timeout=15000)
            for button, panel in [("#appearance", "#appearancePanel"), ("#catena", "#chain")]:
                for verse in (30, 12):
                    q("#passages").get_by_text(str(verse), exact=True).first.click()
                origin = page.url
                q(button).click()
                expect(q(panel)).to_be_visible()
                page.go_back()
                expect(q(panel)).to_be_hidden()
                expect(page).to_have_url(origin)
                expect(q("#position")).to_have_text("Genesis 1:12")
                page.go_forward()
                expect(q(panel)).to_be_visible()
                page.keyboard.press("Escape")
                expect(q(panel)).to_be_hidden()
                page.wait_for_function("!history.state?.readerTool")
                q("#passages").get_by_text("15", exact=True).first.click()
                page.go_back()
                expect(q("#position")).to_have_text("Genesis 1:12")
                page.go_back()
                expect(q("#position")).to_have_text("Genesis 1:30")
        finally:
            page.close()
