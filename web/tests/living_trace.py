"""Trace real published records in the packaged reader with and without the map."""

from playwright.sync_api import expect


def check_trace(browser, base):
    for width, height in [(1366, 900), (393, 851), (320, 568)]:
        page = browser.new_page(
            viewport={"width": width, "height": height},
            has_touch=width < 500, is_mobile=width < 500, reduced_motion="reduce",
        )
        page.set_default_timeout(12000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(base)
        q = page.locator
        # The reader enables Living Cosmos after loading the published catalogue.
        q("#livingOpen:not([hidden])").wait_for(state="attached")
        if q("#menu").is_visible():
            q("#menu").click()
        q("#livingOpen").click()
        q(".lcStar").first.wait_for()
        query = q(".lcControls input")
        query.fill("Melchizedek")
        trace = q(".lcPosition button")
        trace.click()
        q(".lcExamples button").filter(has_text="Melchizedek").click()
        expect(q(".lcEvidence h2")).to_contain_text("Genesis 14")
        q(".lcRail button").last.click()
        expect(q(".lcEvidence")).to_contain_text("Cyprian")
        expect(q(".lcEvidence > a").first).to_be_visible()
        q(".lcTraceTop button").filter(has_text="Source").click()
        expect(q(".lcEvidence > a").first).to_be_focused()
        expect(q(".lcPathSky .now")).to_have_count(1)
        page.keyboard.press("Escape")
        expect(trace).to_be_focused()
        expect(query).to_have_value("Melchizedek")
        page.get_by_role("button", name="Text list", exact=True).click()
        trace.click()
        page.get_by_label("Starting star", exact=True).fill("Psalm 110:4")
        q(".lcChoices button").first.click()
        page.get_by_label("Destination", exact=True).fill("Hebrews 7:1‑3")
        q(".lcChoices button").first.click()
        steps = q(".lcTrack button")
        expect(steps.first).to_contain_text("Psalm 110:4")
        expect(steps.last).to_contain_text("Hebrews 7:1–3")
        assert steps.count() > 2
        steps.last.click()
        expect(q(".lcEvidence h2")).to_have_text("Hebrews 7:1–3")
        expect(q(".lcPathSky .lit")).to_have_count(steps.count())
        assert q("#living").evaluate("e => e.scrollWidth <= e.clientWidth + 1")
        q(".lcTraceTop button").filter(has_text="Return").click()
        expect(q(".lcList .lcStar").first).to_be_visible()
        expect(query).to_have_value("Melchizedek")
        # Search accepts pasted punctuation, evidence retains the published labels.
        trace.click()
        page.get_by_label("Starting star", exact=True).fill("Genesis 14:18-20")
        q(".lcChoices button").first.click()
        page.get_by_role("button", name="Include shared verses", exact=True).click()
        page.get_by_label("Destination", exact=True).fill("Salem")
        q(".lcChoices button").first.click()
        q(".lcRail button").last.click()
        expect(q(".lcEvidence h2")).to_have_text("Salem")
        expect(q(".lcEvidence")).to_contain_text("Overlap only · Genesis 14:18–20 / Genesis 14:18.")
        q(".lcTraceTop button").filter(has_text="Return").click()
        expect(trace).to_be_focused()
        if width == 320:
            page.add_style_tag(content="html {font-size:200% !important}")
            trace.click()
            q(".lcExamples button").first.click()
            q(".lcRail button").last.click()
            expect(q(".lcEvidence h2")).to_be_in_viewport()
            q(".lcEvidence button").filter(has_text="Back to steps").click()
            expect(q(".lcRail button").last).to_be_in_viewport()
            page.keyboard.press("Escape")
            expect(trace).to_be_focused()
        assert not errors, errors
        page.close()
        print("Living Cosmos trace passed", width, height)
