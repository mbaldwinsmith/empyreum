"""Run with CHROMIUM=/path/to/chromium python web/tests/search_access.py <staged Pages URL>.

Only use disposable contexts. Quotas and transaction failures are simulated.
"""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

AXE = Path(__file__).resolve().parents[1] / "node_modules/axe-core/axe.min.js"


def audit(page):
    assert page.evaluate("""() => [document.documentElement, document.querySelector('#panelBody')]
        .every(el => el.scrollWidth <= el.clientWidth + 1)""")
    issues = page.evaluate("""async () => (await axe.run(document.querySelector('dialog[open]')))
        .violations.map(v => [v.id, v.nodes.map(n => n.target)])""")
    assert not issues, issues


def check(page, base, scenario):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    if scenario == 'write failure':
        # Inject a synchronous put failure inside each inline search worker.
        page.add_init_script("""const makeURL = URL.createObjectURL.bind(URL)
          URL.createObjectURL = blob => {
            if (blob.type?.includes('javascript')) {
              blob = new Blob([`IDBObjectStore.prototype.put = function () {
                throw new DOMException('Simulated full device','QuotaExceededError')
              };\n`, blob], {type:blob.type})
            }
            return makeURL(blob)
          }""")
    page.goto(base)
    page.locator('#skyFind').wait_for()
    if isinstance(scenario, int):
        session = page.context.new_cdp_session(page)
        session.send('Storage.overrideQuotaForOrigin', {
            'origin': page.evaluate('location.origin'), 'quotaSize': scenario})
        assert page.evaluate('navigator.storage.estimate().then(x=>x.quota)') == scenario
    key = page.keyboard.press
    page.locator('#skyFind').focus()
    key('Enter')
    field = page.locator('.universalSearch input')
    assert field.evaluate('e=>e===document.activeElement')
    if scenario == 'keyboard':
        page.add_script_tag(path=str(AXE))
        audit(page)
        for query, expected in [('lang:he lemma:"1254 a"', '53 occurrences'),
                                ('lang:grc lemma:λόγος', '330 occurrences'),
                                ('lang:la Verbum', 'occurrences'),
                                ('in:catena Isaiah 6:6 AND Gregory', '3 Catena results')]:
            field.fill(query)
            key('Enter')
            page.locator('.searchAnnouncement').filter(has_text=expected).first.wait_for(state='attached')
            audit(page)
        page.emulate_media(forced_colors='active', reduced_motion='reduce')
    field.fill('in:text bread AND wine -water')
    key('Enter')
    host = page.locator('.fullSearch')
    host.locator('summary').focus()
    for k in ['Enter', 'Tab', 'Space', 'Tab', 'Tab', 'Tab']:
        key(k)
    assert host.get_by_role('checkbox').is_checked()
    button = host.locator('form button')
    assert button.evaluate('e=>e===document.activeElement')
    if scenario == 'keyboard':
        key('Enter')
        assert host.locator('>button').evaluate('e=>e===document.activeElement')
        key('Enter')
        assert 'stopped' in host.locator('>p').inner_text()
        assert button.evaluate('e=>e===document.activeElement')
    key('Enter')
    button.wait_for()
    host.locator('form button:enabled').wait_for(timeout=90000)
    assert button.evaluate('e=>e===document.activeElement')
    assert '42 matching paragraphs in 37 of 1897' in host.locator('>p').inner_text()
    notice = host.locator('details p').inner_text()
    if scenario == 'keyboard':
        assert 'indexed · 3' in notice, notice
        page.emulate_media(forced_colors='none')
        audit(page)
    else:
        assert 'could not be saved' in notice, notice
        assert ('indexed · 1' if scenario == 2000000 else 'indexed · 0') in notice, notice
    host.locator('details button').press('Enter')
    host.get_by_text('Local search index deleted.').wait_for()
    assert not host.get_by_role('checkbox').is_checked()
    key('Escape')
    assert page.locator('#skyFind').evaluate('e=>e===document.activeElement')
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        for scenario in ['write failure', 1024, 2000000, 'keyboard']:
            page = browser.new_page(viewport={'width': 320, 'height': 720})
            check(page, sys.argv[1], scenario)
            print(scenario, 'passed', flush=True)
            page.close()
        browser.close()
