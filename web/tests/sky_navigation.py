"""Run against staged Pages with CHROMIUM set to the browser executable."""
import math
import os
import sys

from playwright.sync_api import sync_playwright, expect


def centre(locator):
    box = locator.bounding_box()
    return box['x'] + box['width'] / 2, box['y'] + box['height'] / 2


def position(page):
    return page.locator('#labels .highlight:visible').first.evaluate("""label=>{
      const r=label.getBoundingClientRect()
      return [r.left+r.width/2+parseFloat(label.style.getPropertyValue('--dx')),
              r.top+r.height/2+parseFloat(label.style.getPropertyValue('--dy'))]
    }""")


def check(page, base, touch):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base+'?view=figures&id=mary')
    page.wait_for_selector('.starGroup:visible')
    page.wait_for_function("document.querySelectorAll('#related button').length===60")
    back = page.locator('#skyNav [data-back]')
    focus = page.locator('#skyNav [data-focus]')
    x, y = position(page)
    if touch:
        session = page.context.new_cdp_session(page)
        # Start off centre. Double the gap and move both fingers together.
        for i in range(6):
            points = [dict(x=x+65+25*i/5, y=y+sign*22*(1+i/5), id=j+1)
                      for j, sign in enumerate((-1, 1))]
            session.send('Input.dispatchTouchEvent', dict(
                type='touchMove' if i else 'touchStart', touchPoints=points))
        session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
        expected = x-65+25, y
    else:
        page.mouse.move(x+100, y-40)
        page.mouse.wheel(0, -300)
        expected = x+100-100*math.exp(.6), y-40+40*math.exp(.6)
    expect(back).to_be_enabled()
    assert math.dist(position(page), expected) < 2, (position(page), expected)
    back.click()
    assert math.dist(position(page), (x, y)) < 1
    if not touch:
        page.mouse.move(x, y)
        page.mouse.down(button='right')
        page.mouse.move(x+80, y+40, steps=4)
        page.mouse.up(button='right')
        assert math.dist(position(page), (x+80, y+40)) < 2
        back.click()
    focus.click()
    page.click('#closer')
    focus.click()
    expect(focus).to_have_attribute('aria-pressed', 'false')
    assert math.dist(position(page), (x, y)) < 1

    def fly(target):
        a, b = centre(target)
        if touch:
            page.touchscreen.tap(a, b)
            page.touchscreen.tap(a, b)
        else:
            page.mouse.dblclick(a, b)

    page.click('#rings')
    label = page.locator('#labels span:visible').last
    name = label.get_attribute('data-id')
    original = page.input_value('#level')
    fly(label)
    expect(page.locator('#skyPreview')).to_be_visible()
    assert page.input_value('#level') == original, name
    back.click()
    page.click('#allVerses')
    mark = page.locator('#fieldMark')
    mark.wait_for()
    title = mark.inner_text()
    fly(mark)
    expect(page.locator('#versePreview')).to_contain_text(title)
    assert mark.inner_text() == title
    page.click('#verseNav [data-back]')
    page.goto(base)
    page.wait_for_selector('#livingOpen:visible, #menu:visible')
    if page.is_visible('#menu'):
        page.click('#menu')
    page.click('#livingOpen')
    card = page.locator('.lcStar').first
    card.wait_for()
    before = centre(page.locator('.lcWindow'))
    fly(card)
    expect(page.locator('.lcNote')).to_be_visible()
    assert math.dist(before, centre(page.locator('.lcWindow'))) < 1
    page.click('.lcCamera [data-back]')
    expect(page.locator('.lcNote')).to_be_hidden()
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        for touch in (False, True):
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),
                args=['--disable-webgl'] if touch else ['--enable-unsafe-swiftshader'])
            page = browser.new_page(viewport=dict(width=390 if touch else 1440, height=844 if touch else 900),
                reduced_motion='reduce', has_touch=touch, is_mobile=touch)
            check(page, sys.argv[1], touch)
            print('Touch' if touch else 'Desktop', 'passed')
            browser.close()
