"""Exercise every approved Ark passage against a staged Pages build."""
import json
import os
from pathlib import Path
import sys
from urllib.parse import quote

from playwright.sync_api import expect, sync_playwright


def check(page, base):
    records = json.loads((Path(__file__).resolve().parents[2] / 'sources/alpha/cosmos.json').read_text())['items']
    root, = [c for c in records if c['title'] == 'Mary, the living Ark']
    children = [c for c in records if c.get('collection') == root['id']]
    assert len(children) == 4
    def title(child):
        return child['title'].replace('the Unborn John', 'St John in the Womb')

    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + '?view=figures&id=mary')
    get = page.locator
    expect(get('#related button')).to_have_count(71, timeout=15000)
    get('#figureCategory').select_option('2')
    for child in children:
        expect(get(f'#related button[data-star="{child["id"]}"]')).to_have_count(1)
    get('#readStar').click()
    get('.figureOrbit button').nth(2).click()
    for child in children:
        card = get(f'.figureCards button[data-ref="{child["id"]}"]')
        expect(card).to_contain_text(child['citation'].split(' · ')[0])
        card.click()
        expect(get('.figureEvidence .hist h2')).to_have_text(title(child))
        get('.figureEvidence button').first.click()
        expect(card).to_be_focused()
    page.keyboard.press('Escape')
    for layer in ['fathers', 'tradition']:
        get('#layer').select_option(layer)
        for child in children:
            get('#stars').select_option(child['id'])
            expect(get('#related button')).to_have_count(len(child['readings']))
    panel = get('#panelBody')
    for child in children:
        page.goto(base + '?view=connections&id=' + quote(root['id'], safe=''))
        topic = page.get_by_role('button', name=title(child), exact=True, include_hidden=True)
        panel.locator('details').filter(has=topic).locator('summary').first.click()
        panel.get_by_role('button', name=title(child), exact=True).click()
        name = child['citation'].split(' · ')[0]
        # The Catena excerpt may precede the editorial paragraph. Saint
        # titles can apply to the writer and to figures within the claim.
        paragraphs = panel.locator('.hist p').all_inner_texts()
        assert any('St ' + name in text and text.replace('St ', '') == child['claim']
                   for text in paragraphs)
        assert child['source'] in panel.locator('a').evaluate_all('aa=>aa.map(a=>a.href)')
        assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        link = panel.get_by_text('Link to this connection').evaluate('el=>el.href')
        for label, *_ in child['readings']:
            page.goto(link)
            panel.get_by_text(label, exact=True).first.click()
            get('#reading').wait_for()
            get('#refs').click()
            panel.get_by_text('Figure · The Blessed Virgin Mary', exact=True).first.wait_for()
            panel.get_by_text(title(child), exact=True).first.click()
            expect(get('#stars')).to_have_value(child['id'])
        print(child['title'], len(child['readings']), 'return journeys passed')
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        for width in (320, 1280):
            page = browser.new_page(viewport={'width': width, 'height': 800}, has_touch=width == 320,
                                    is_mobile=width == 320, reduced_motion='reduce')
            page.set_default_timeout(10000)
            check(page, sys.argv[1])
            page.close()
            print(width, 'passed')
        browser.close()
