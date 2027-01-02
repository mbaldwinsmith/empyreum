"""Check the same published witnesses through discovery, map and trace."""
from playwright.sync_api import expect
import catena


def check_cosmos_catena(browser, base):
    page = browser.new_page(viewport={"width": 1366, "height": 900}, reduced_motion="reduce")
    q = page.locator
    try:
        page.goto(base)
        q("#skyFind").click()
        q("select[aria-label=Collections]").select_option(label="Living Catena")
        field = q(".universalSearch input")
        for term in ("Isaiah 6:1‑7", "Isaiah 6:1 - 7", "Isaiah 6:1—7"):
            field.fill(term)
            field.press("Enter")
            expect(q(".discovery h3").first).to_have_text("Living Catena · 7", timeout=25000)
        field.fill("Isaiah 6:1-999")
        field.press("Enter")
        expect(q("#panelBody")).to_contain_text("Check the range")
        expect(q(".discovery article")).to_have_count(0)
        q("#dismiss").click()
        q("#livingOpen").click()
        query = q(".lcControls input")
        query.fill("breaking of Bread")
        card = q(".lcStar").filter(has_text="The Eucharist").first
        card.press("Enter")
        quote = q(".lcStory .sourceExcerpt")
        expect(quote).to_contain_text("Augustine of Hippo")
        expect(quote).to_contain_text("breaking of Bread")
        quote.locator("summary").click()
        expect(quote.locator("a").first).to_be_visible()
        page.keyboard.press("Escape")
        query.fill("Genesis 14:18-20")
        expect(q(".lcStar").first).to_contain_text("Genesis 14:18–20")
        query.fill("")
        q(".lcControls select").first.select_option("Living Catena")
        first = q(".lcStar").first
        first.press("Enter")
        expect(quote.locator("blockquote")).to_be_visible()
        words = quote.locator("blockquote").inner_text()
        q(".lcStory").get_by_text("Switch to this star").click()
        expect(quote.locator("blockquote")).to_have_text(words)
        q(".lcPosition button").click()
        q(".lcChoices button:enabled").first.click()
        expect(q(".lcEvidence .sourceExcerpt blockquote")).to_have_text(words)
        page.add_style_tag(content="html{font-size:200% !important}")
        q(".lcEvidence").get_by_text("Back to steps").click()
        expect(q(".lcRail button").last).to_be_focused()
    finally:
        page.close()

    page = browser.new_page(viewport={"width": 1280, "height": 800})
    try:
        catena.check(page, base)
    finally:
        page.close()
