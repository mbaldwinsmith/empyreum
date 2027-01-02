"""Observatory regression journeys on the packaged reader, using isolated profiles."""
import re
from playwright.sync_api import expect


def check_observatory(browser, base):
    for width, height in [(1440, 900), (393, 851), (320, 568)]:
        page = browser.new_page(
            viewport={"width": width, "height": height},
            reduced_motion="reduce", has_touch=width < 500, is_mobile=width < 500,
        )
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(12000)
        q = page.locator
        page.goto(base + "#v1/edition:engDRA/snapshot:2b109e276efe831d20ffb722b73b165f7ec3300b9a9d99ae110de4a0046fdd15/v/segment:d2796f3027b042888a405effdcb2fb6f")
        expect(q("#position")).to_have_text("John 3:16")
        origin = page.url
        q("#catena").click()
        expect(q("#witnesses")).to_contain_text("No reviewed parallel")
        expect(q("#witnesses")).to_contain_text("WEB British")
        page.keyboard.press("Escape")
        expect(q("#catena")).to_be_focused()
        assert page.url == origin
        if not q("#edition").is_visible():
            q("#position").click()
        q("#edition").select_option(label="WEB British · comparison")
        expect(page).to_have_url(re.compile(r"#v1/edition:eng-webbe/"))
        expect(q("#position")).to_have_text("John 3:16")
        if not q("#back").is_visible():
            q("#moreTools").click()
        q("#back").click()
        expect(page).to_have_url(origin)
        # A positive control against the packaged history directory.
        q("#passages button").first.click()
        expect(q("#position")).to_have_text("John 3:1")
        q("#catena").click()
        expect(q("#witnesses .witness h3").first).to_be_visible()
        expect(q("#leaf")).to_contain_text("Douay–Rheims")
        page.keyboard.press("Escape")
        expect(q("#position")).to_have_text("John 3:1")
        page.goto(base)
        page.reload()

        def connections():
            if q("#menu").is_visible():
                q("#menu").click()
            q("#connections").click()

        connections()
        if width == 320:
            page.add_style_tag(content="html {font-size:200% !important}")
        q(".firstReadings button").filter(has_text="Syncletica").click()
        heading = q("#panelBody .hist h2").first
        expect(heading).to_be_in_viewport()
        read = page.get_by_role("button", name="Open in Lectio", exact=True)
        read.click()
        expect(q("#quietTitle")).to_have_text("Hebrews 12:29")
        page.keyboard.press("Escape")
        expect(read).to_be_focused()
        page.get_by_role("button", name="Save connection", exact=True).click()
        expect(q("#panelBody [role=status]").first).to_contain_text("Saved")
        page.reload()
        connections()
        page.get_by_role("button", name="Saved connections", exact=True).click()
        expect(q(".skyResults button:visible")).to_have_count(1)
        q(".skyResults button:visible").click()
        expect(heading).to_contain_text("Syncletica")
        expect(q("#panelBody .hist")).to_be_visible()
        q("#dismiss").click()
        q("#layer").select_option("connections")
        q("#readStar").click()
        q("#panelBody summary").filter(has_text="Switch connection").click()
        picker = page.get_by_label("Connection to open", exact=True)
        picker.select_option(index=1)
        target = picker.input_value()
        page.get_by_role("button", name="Open selected connection").click()
        expect(q("#panelBody")).to_have_attribute("data-map-connection", target)
        q("#dismiss").click()
        expect(q("#stars")).to_have_value(target)
        assert not errors, errors
        page.close()
        print("Observatory passed", width, height)
