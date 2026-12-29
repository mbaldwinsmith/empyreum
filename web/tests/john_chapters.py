"""Run with Playwright, CHROMIUM and the URL of a packaged preview."""
import gzip
import json
import os
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def check(page, base):
    page.set_default_timeout(9000)
    with gzip.open(Path(__file__).resolve().parents[2] / 'sources/alpha/history.json.gz') as stream:
        units = {u['digest']: u for u in json.load(stream)['units']}
    page.goto(base)
    at = page.locator
    items = page.eval_on_selector('#cosmos-connections', 'e=>JSON.parse(e.textContent).items')
    readings = [r for r in items if r.get('code', '').startswith('JN21-')]
    assert len(readings) == 21
    panel = at('#panelBody')
    at('#layer').select_option('connections')
    page.get_by_label('Connection display').select_option('St John · chapter by chapter')
    assert at('#stars option').evaluate_all('opts=>opts.map(o=>o.value)') == [r['id'] for r in readings]
    for row, label in zip(readings, at('#stars option').all_text_contents(), strict=True):
        row['title'] = label
    for i, row in enumerate(readings):
        at('#stars').select_option(row['id'])
        at('#readStar').click()
        expect(panel.locator('.hist h2')).to_have_text(row['title'])
        if i == 18:
            expect(panel).to_contain_text('pierced his side')
        if i == 19:
            expect(panel).to_contain_text('disputed')
        if i < 20:
            panel.get_by_text(readings[i+1]['title'], exact=True).first.click()
            panel.get_by_text('Back to '+row['title'], exact=True).click()
        panel.get_by_text('Read in Empyreum', exact=True).click()
        unit = units[row['writing']]
        expect(panel.locator('.hist-text :focus')).to_have_text(unit['paragraphs'][row['paragraph']-1])
        panel.get_by_text('Back to '+row['title'], exact=True).click()
        label, route, _ = row['passages'][0]
        panel.get_by_text(label, exact=True).first.click()
        at('#reading').wait_for()
        page.wait_for_function('hash=>location.hash===hash', arg=route)
        at('#refs').click()
        panel.get_by_text(row['title'], exact=True).first.click()
        expect(at('#stars')).to_have_value(row['id'])
        print(row['code'], 'passed', flush=True)


if __name__ == '__main__':
    with sync_playwright() as pw:
        width = int(sys.argv[2])
        flag = '--disable-webgl' if width < 600 else '--enable-unsafe-swiftshader'
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=[flag])
        check(browser.new_page(viewport={'width': width, 'height': 840},
                               has_touch=width < 600), sys.argv[1])
        browser.close()
