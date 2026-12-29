"""Test the display of the same names across the staged reader and source indexes."""
import os
import sys

from playwright.sync_api import expect, sync_playwright


def check(page, base):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base)
    get = page.locator
    panel = get('#panelBody')

    def open_menu(selector):
        if not get(selector).is_visible():
            get('#menu').click()
        get(selector).click()

    get('#layer').select_option('figures')
    for query in ['Peter', 'Saint Peter', 'St. Peter']:
        get('#starFilter').fill(query)
        expect(get('#stars option[value=peter]')).to_have_text('St Simon Peter')
    get('#starFilter').fill('')
    expect(get('#stars option[value=judas]')).to_have_text('Judas Iscariot')
    get('#layer').select_option('tradition')
    expect(get('#stars')).to_contain_text('St Chrysostom comments on John 1:1')
    open_menu('#year')
    panel.get_by_role('button', name='Apostolic Fathers', exact=True).click()
    expect(panel).to_contain_text('St Ignatius of Antioch')
    expect(panel).to_contain_text('Martyrdom of Polycarp')
    page.keyboard.press('Escape')
    open_menu('#openHistory')
    panel.get_by_role('button', name='Writings', exact=True).click()
    expect(panel).to_contain_text('St Augustine of Hippo · Confessions')
    expect(panel).to_contain_text('St John Chrysostom · On John')
    page.keyboard.press('Escape')
    open_menu('#sourceIndex')
    options = panel.locator('select[aria-label="Attribution"] option')
    expect(options.first).to_be_attached(timeout=30000)
    labels = options.all_text_contents()
    for label in ['St Isaac of Nineveh', 'St Jerome', 'St John Damascene',
                  'St Jacob of Serugh', 'Pseudo-Augustine', 'Origen of Alexandria']:
        assert label in labels, label
    assert not any('St St ' in label or 'Pseudo-St ' in label for label in labels)
    assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        for width in (393, 1366):
            page = browser.new_page(viewport=dict(width=width, height=851), reduced_motion='reduce',
                                    is_mobile=width == 393, has_touch=width == 393)
            page.set_default_timeout(15000)
            check(page, sys.argv[1])
            page.close()
            print(width, 'passed')
        browser.close()
