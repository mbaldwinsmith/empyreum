"""G08–09 and H10, packaged preview. Local correction previews only."""
import os
import sys
from urllib.parse import quote

from playwright.sync_api import expect, sync_playwright


def check(page, base):
    page.set_default_timeout(7000)
    page.goto(base)
    at = page.locator
    records = page.eval_on_selector('#cosmos-connections', 'e=>JSON.parse(e.textContent).items')
    guide = page.eval_on_selector('#guide', 'e=>JSON.parse(e.textContent)')
    rows = {r['code']: r for r in records if 'code' in r}
    panel = at('#panelBody')
    at('#layer').select_option('connections')
    select = page.get_by_label('Connection display')
    select.select_option('St John · chapter by chapter')
    chapters = [r for k,r in rows.items() if k.startswith('JN21-')]
    assert at('#stars option').evaluate_all('opts=>opts.map(o=>o.value)') == [r['id'] for r in chapters]
    for row, label in zip(chapters, at('#stars option').all_text_contents(), strict=True):
        row['title'] = label
    select.select_option('People')
    at('#starFilter').fill('St James')
    expect(at('#stars option')).to_have_count(2)
    assert set(at('#stars option').all_text_contents()) == {rows[k]['title'] for k in ['P1','P2']}
    at('#starFilter').fill('James the brother of the Lord')
    expect(at('#stars')).to_be_disabled()
    for key, row in rows.items():
        link = base + '?view=connections&id=' + quote(row['id'], safe='')
        page.goto(link)
        expect(panel.locator('.hist h2')).to_have_text(row['title'])
        if key.startswith('E'):
            expect(panel).to_contain_text('El-Qubeibeh')
            expect(panel).to_contain_text('Nicopolis')
        if row.get('paragraph'):
            panel.get_by_text('Read in Empyreum', exact=True).click()
            expect(panel.locator('.hist-text :focus')).to_have_count(1, timeout=15000)
            assert panel.get_by_label('Jump to a paragraph or chapter').input_value() == str(row['paragraph']-1)
            assert panel.locator('a',has_text=row['title']).first.evaluate('a=>a.href') == link
        for label, _, _ in row['passages']:
            page.goto(link)
            panel.get_by_text(label, exact=True).first.click()
            at('#reading').wait_for()
            at('#refs').click()
            panel.get_by_text(row['title'], exact=True).first.click()
            expect(at('#stars')).to_have_value(row['id'])
        print(key, 'returned', flush=True)
    for trail in guide['trails']:
        for card in trail['cards']:
            page.goto(base)
            key = card['id']
            role = guide['layers']['cards'][key][-1]
            at('#layer').select_option('tradition')
            at('#stars').select_option(key)
            at('#readStar').click()
            expect(panel).to_contain_text(role)
            label = next(v for v,_ in card['refs'] if v.startswith('WEB'))
            panel.get_by_text(label, exact=True).first.click()
            at('#reading').wait_for()
            at('#refs').click()
            group = panel.locator('.trails > details').filter(has_text=role).first
            group.locator('summary').first.click()
            step = group.locator('section').filter(has_text=role).first
            step.locator('.correction summary').click()
            step.locator('textarea').fill('Local preview')
            expect(step.locator('pre')).to_contain_text('Record · '+key)
            expect(step.locator('pre')).to_contain_text('Version · '+card['revision'])
            print(key, role, flush=True)


if __name__ == '__main__':
    with sync_playwright() as pw:
        for width, flag in [(320,'--disable-webgl'),(1200,'--enable-unsafe-swiftshader')]:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=[flag])
            check(browser.new_page(viewport={'width':width,'height':840}), sys.argv[1])
            browser.close()
