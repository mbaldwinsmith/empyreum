"""Reader checks against a staged Pages build. Run with the reading_journeys harness."""
import json
from pathlib import Path


def check(page, base):
    root = Path(__file__).resolve().parents[2]
    rows = json.loads((root / 'sources/alpha/semantic.json').read_bytes())
    pin = json.loads((root / 'web/src/semantic-pin.json').read_bytes())
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))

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
    page.fill('#witnesses input[type=search]', 'Cyril')
    card = page.locator('.witness:visible')
    assert card.count() == 1
    card.locator('summary').first.click()
    card.locator('blockquote').wait_for()
    assert 'coal' in card.locator('blockquote').inner_text().lower()
    for panel in page.locator('#witnesses .hist').all():
        panel.locator('summary').first.click()
        panel.get_by_text('Inspect paragraph', exact=False).first.click()
        panel.locator('blockquote').first.wait_for()
    page.keyboard.press('Escape')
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
    page.keyboard.press('Escape')
    assert abs(before - selected.bounding_box()['y']) < 2
    page.click('#appearance')
    page.click('#resetType')
    page.keyboard.press('Escape')
    open_passage('James 1:5–8')
    shepherd = page.locator('.witness').filter(has_text='Commandments').first
    shepherd.locator('summary').first.click()
    shepherd.get_by_text('Source files for this work').click()
    assert shepherd.locator('details details a').count() == 12
    page.keyboard.press('Escape')
    open_passage('Matthew 18:21–24', True)
    page.get_by_text('Also linked to Matthew 18:21–24').first.wait_for()
    page.keyboard.press('Escape')
    assert not errors, errors
