"""Touch and keyboard routes on the packaged site with graphics disabled."""
from playwright.sync_api import expect


def check_pilgrim(browser, base):
    for width, height in [(320, 568), (360, 740), (393, 851), (430, 932)]:
        page = browser.new_page(viewport=dict(width=width, height=height),
                                reduced_motion="reduce", is_mobile=True, has_touch=True)
        page.set_default_timeout(12000)
        q = page.locator
        page.goto(base)
        q("#stars option").first.wait_for(state="attached")
        pan = q("#skyNav [data-pan]")
        pan.tap()
        expect(pan).to_have_attribute("aria-pressed", "true")
        pan.press("Space")
        expect(pan).to_have_attribute("aria-pressed", "false")
        assert q("#skyNav").evaluate("""e=>e.getBoundingClientRect().right <=
            document.querySelector('#camera').getBoundingClientRect().left""")
        q("#skyNav [data-list]").tap()
        expect(q("#stars")).to_be_focused()
        q("#readStar").tap()
        q("#passages bdi").first.wait_for()
        origin = page.url.split("#")[-1]
        if q("#sheetSize").is_visible():
            q("#expandReader").tap()
        verse = q("#passages bdi").nth(14)
        verse.evaluate("e=>e.parentElement.scrollIntoView()")
        page.wait_for_timeout(200)
        if width == 393:
            for w, h in [(height, width), (width, height)]:
                page.set_viewport_size(dict(width=w, height=h))
                expect(verse).to_be_in_viewport()
                page.wait_for_timeout(200)
                expect(verse).to_be_in_viewport()
            q("#lectio").tap()
            anchor = q("#quietText p").nth(19)
            anchor.evaluate("e=>e.closest('dialog').scrollTop += e.getBoundingClientRect().top-document.querySelector('.quietBar').getBoundingClientRect().bottom")
            expect(anchor).to_be_in_viewport()
            q("#quietSize").tap()
            expect(q("#quiet.larger")).to_be_visible()
            expect(anchor).to_be_in_viewport()
            page.set_viewport_size(dict(width=height, height=width))
            expect(anchor).to_be_in_viewport()
            page.wait_for_function("""() => {
                const row=document.querySelectorAll('#quietText p')[19]
                return Math.abs(row.getBoundingClientRect().top -
                    document.querySelector('.quietBar').getBoundingClientRect().bottom) < 3
            }""", timeout=5000)
            page.set_viewport_size(dict(width=width, height=height))
            expect(anchor).to_be_in_viewport()
            q("#quietExit").tap()
            expect(verse).to_be_in_viewport()
        page.goto(base)
        if width == 320:
            expect(q("#firstVisit")).to_contain_text("Resume")
            q("#firstVisit").tap()
        else:
            q("#menu").tap()
            q("#pickUp").tap()
        expect(verse).to_be_in_viewport()
        q("#passages bdi").first.wait_for()
        assert page.url.split("#")[-1] == origin
        if not q("#saved").is_visible():
            q("#moreTools").tap()
        q("#save").tap()
        expect(q("#save")).to_have_attribute("aria-pressed", "true")
        expect(q("#feedback")).to_have_text("Bookmark saved.")
        q("#saved").tap()
        page.get_by_role("button", name="Clear reading history").tap()
        expect(page.get_by_text("Recently read · 0", exact=True)).to_be_attached()
        page.keyboard.press("Escape")
        expect(q("#save")).to_have_attribute("aria-pressed", "true")
        page.goto(base)
        q("#menu").tap()
        expect(q("#pickUp")).to_be_hidden()
        page.keyboard.press("Escape")
        page.set_viewport_size(dict(width=height, height=width))
        page.add_style_tag(content="html{font-size:200% !important}")
        page.wait_for_timeout(250)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        page.close()
        print("Pilgrim passed", width, height, flush=True)
