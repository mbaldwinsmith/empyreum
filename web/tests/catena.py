"""Reader checks against a staged Pages build. Run with the reading_journeys harness."""
import json
from pathlib import Path


def check(page, base):
    root = Path(__file__).resolve().parents[2]
    rows = json.loads((root / 'sources/alpha/semantic.json').read_bytes())
    pin = json.loads((root / 'web/src/semantic-pin.json').read_bytes())
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def dismiss():
        page.keyboard.press('Escape')
        # Closing a tool consumes its same-URL history entry asynchronously.
        page.wait_for_function("!history.state?.readerTool && !document.querySelector('#chain[open],#appearancePanel[open]')")

    def open_passage(label, secondary=False):
        row = next(r for r in rows if r[2] == label and (not secondary or len(r) > 5))
        vs = row[5][0][1] if secondary else row[3]
        suffix = ['v', vs[0]] if len(vs) == 1 else ['r', vs[0], vs[-1]]
        route = '/'.join(['#v1', pin['edition'], pin['snapshot'], *suffix])
        page.goto(base + route)
        page.wait_for_function("label => document.querySelector('#position').textContent === label",
                               arg=row[5][0][0] if secondary else label)
        page.click('#catena')
        page.wait_for_selector('.witness')

    open_passage('Isaiah 6:1–7')
    assert page.locator('.witness').count() == 7
    search = page.locator('#witnesses input[type=search]')
    search.fill('Check source')
    assert page.locator('.witness:visible').count() == 0
    search.fill('spiritual coal')
    assert page.locator('.witness:visible').filter(has_text='Cyril').count() == 1
    search.fill('Cyril')
    card = page.locator('.witness:visible')
    assert card.count() == 1
    card.locator('.sourceExcerpt summary').click()
    card.locator('.sourceExcerpt a').wait_for()
    card.locator(':scope > details > summary').click()
    paragraph = card.locator(':scope > details blockquote')
    paragraph.wait_for()
    assert 'coal' in paragraph.inner_text().lower()
    origin = page.url
    page.go_back()
    page.locator('#chain').wait_for(state='hidden')
    assert page.url == origin
    page.go_forward()
    paragraph.wait_for()
    assert search.input_value() == 'Cyril'
    assert card.locator('.sourceExcerpt a').is_visible()
    for panel in page.locator('#witnesses .hist').all():
        panel.locator('summary').first.click()
        panel.get_by_text('Inspect paragraph', exact=False).first.click()
        panel.locator('blockquote').first.wait_for()
    dismiss()
    assert page.evaluate('document.activeElement.id') == 'catena'
    if page.locator('#moreTools').is_visible():
        assert not page.locator('#save').is_visible()
        page.click('#moreTools')
        assert page.locator('#save').is_visible()
        page.click('#moreTools')
    page.locator('#passages button').nth(9).click()
    selected = page.locator('#passages [aria-current]')
    before = selected.bounding_box()['y']
    page.click('#appearance')
    page.select_option('#scale', '4')
    page.select_option('#margin', '2')
    dismiss()
    assert abs(before - selected.bounding_box()['y']) < 2
    page.click('#appearance')
    page.click('#resetType')
    dismiss()
    open_passage('James 1:5–8')
    shepherd = page.locator('.witness').filter(has_text='Commandments').first
    assert search.count() == 0
    assert page.locator('.witness').count() == 1
    shepherd.locator(':scope > details > summary').click()
    shepherd.get_by_text('Source files for this work').click()
    assert shepherd.locator(':scope > details details a').count() == 12
    dismiss()
    open_passage('Matthew 18:21–24', True)
    page.get_by_text('Also linked to Matthew 18:21–24').first.wait_for()
    dismiss()
    assert not errors, errors
