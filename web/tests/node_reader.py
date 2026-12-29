"""Run with CHROMIUM against a packaged preview, like sky_navigation.py."""
import os
import sys

from playwright.sync_api import expect, sync_playwright
from sky_navigation import centre, position


def check(page, base, touch):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    q = page.locator

    def press(target, twice=False):
        x, y = centre(target)
        if touch:
            for _ in range(2 if twice else 1):
                page.touchscreen.tap(x, y)
        else:
            page.mouse.click(x, y, click_count=2 if twice else 1)

    def verify_dock(sky, dock):
        expect(q("#skyView")).to_be_visible()
        assert q("#skyView").bounding_box() == sky
        assert q("#workspace").bounding_box() == dock
        expect(q("#expandReader")).to_be_visible()
        assert q("#readerBody").evaluate("b=>b.clientHeight>=85 && b.scrollWidth<=b.clientWidth+1")
        assert q("#passages").evaluate("""p=>{
          const text=p.querySelector('[aria-current]')||p.firstElementChild
          const r=text.getBoundingClientRect(),body=p.closest('#readerBody').getBoundingClientRect()
          return r.top>=body.top-1 && r.top<body.top+30
        }""")

    for layout in ("empyrean", "free"):
        page.goto(base + "?view=" + layout)
        q("#labels span.highlight:visible").first.wait_for()
        page.locator("#space").press("ArrowRight")
        page.locator("#space").press("ArrowUp")
        page.locator("#space").press("Shift+ArrowRight")
        page.click("#closer")
        page.wait_for_timeout(550)
        labels = q("#labels span:visible:not(.highlight):not(.direction)")
        labels.first.wait_for()
        sky = q("#skyView").bounding_box()
        dock = q("#dock").bounding_box()
        start = page.url
        original = q("#stars").input_value()
        before = position(page)
        target = labels.first
        key = target.get_attribute("data-id")
        assert key and key != original
        press(target)
        q("#workspace").wait_for()
        assert q("#stars").input_value() == original
        verify_dock(sky, dock)
        assert position(page) == before
        print(layout, key, q("#position").inner_text(), flush=True)
        if layout == "free":
            page.go_back()
        else:
            page.click("#home")
        q("#workspace").wait_for(state="hidden")
        assert page.url == start
        assert q("#stars").input_value() == original
        assert position(page) == before
        press(q(f'#labels span[data-id="{key}"]:visible').first)
        expect(q("#stars")).to_have_value(key)
        expect(q("#workspace")).to_be_hidden()
        page.wait_for_timeout(600)
        key = labels.first.get_attribute("data-id")
        press(labels.first, True)
        expect(q("#stars")).to_have_value(key)
        expect(q("#workspace")).to_be_hidden()

    page.goto(base + "?view=figures&id=mary")
    page.wait_for_function("document.querySelectorAll('#related button').length === 64")
    q(".starGroup:visible").filter(has_text="Luke").first.click()
    label = q('#labels span.current[data-id^="#v1/"]:visible:not(.direction)').first
    label.wait_for()
    key = label.get_attribute("data-id")
    label = q(f'#labels span[data-id="{key}"]:visible').first
    location = centre(label)
    sky = q("#skyView").bounding_box()
    dock = q("#dock").bounding_box()
    press(label)
    q("#workspace").wait_for()
    verify_dock(sky, dock)
    page.click("#expandReader")
    expect(q("#skyView")).to_be_hidden()
    expect(q("#appearance")).to_be_visible()
    page.click("#expandReader")
    verify_dock(sky, dock)
    if touch:
        portrait = page.viewport_size
        page.set_viewport_size({"width": 851, "height": 393})
        page.wait_for_timeout(350)
        expect(q("#passages [aria-current]")).to_be_in_viewport()
        page.click("#expandReader")
        expect(q("#expandReader")).to_be_in_viewport()
        expect(q("#passages [aria-current]")).to_be_in_viewport()
        page.click("#expandReader")
        page.set_viewport_size(portrait)
        page.wait_for_timeout(350)
        verify_dock(sky, dock)
    assert page.url.endswith(key)
    page.click("#home")
    expect(q("#stars")).to_have_value("mary")
    assert centre(label) == location
    expect(q("#related button")).to_have_count(64)
    press(label)
    expect(q("#layer")).to_have_value("scripture")
    expect(q("#workspace")).to_be_hidden()
    page.wait_for_function("key=>location.hash===key", arg=key)

    page.goto(base + "?view=all")
    for name in ("Gospels", "Luke", "Luke 1"):
        page.get_by_role("button", name=name, exact=True).click()
    page.wait_for_timeout(600)
    label = q(".fieldName:visible").first
    chosen = label.inner_text()
    start = page.url
    sky = q("#skyView").bounding_box()
    dock = q("#fieldDock").bounding_box()
    origin = centre(q("#fieldMark"))
    press(label)
    expect(q("#position")).to_have_text(chosen, timeout=16000)
    verify_dock(sky, dock)
    page.click("#home")
    assert page.url == start and centre(q("#fieldMark")) == origin
    expect(q("#fieldTitle")).to_have_text("Luke 1:1")
    press(page.get_by_role("button", name=chosen, exact=True))
    expect(q("#fieldTitle")).to_have_text(chosen)
    expect(q("#workspace")).to_be_hidden()
    # Switch previews in place, then commit without closing the reader.
    page.goto(base + "?view=free")
    labels = q("#labels span:visible:not(.highlight):not(.direction)")
    labels.nth(1).wait_for()
    page.wait_for_timeout(550)
    original = q("#stars").input_value()
    first, second = [labels.nth(i).get_attribute("data-id") for i in range(2)]
    target = q(f'#labels span[data-id="{second}"]:visible').first
    press(q(f'#labels span[data-id="{first}"]:visible').first)
    q("#workspace").wait_for()
    initial = page.url
    sky = q("#skyView").bounding_box()
    q("#readerBody").evaluate("b=>b.scrollTop=b.scrollHeight")
    assert q("#readerBody").evaluate("b=>b.scrollTop>0")
    press(target)
    page.wait_for_function("url=>location.href!==url", arg=initial)
    assert q("#skyView").bounding_box() == sky
    assert q("#stars").input_value() == original
    assert q("#readerBody").evaluate("b=>b.scrollTop===0")
    press(target)
    expect(q("#workspace")).to_be_hidden()
    expect(q("#stars")).to_have_value(second)
    page.go_back()
    expect(q("#stars")).to_have_value(original)
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--enable-unsafe-swiftshader"])
        for width in (1366, 393):
            mobile = width < 600
            p = browser.new_page(viewport={"width": width, "height": 850}, is_mobile=mobile, has_touch=mobile, reduced_motion="reduce")
            p.set_default_timeout(18000)
            check(p, sys.argv[1], mobile)
            print(width, "passed", flush=True)
            p.close()
        browser.close()
