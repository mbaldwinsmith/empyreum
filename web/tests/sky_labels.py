"""Run with CHROMIUM set against a packaged preview, passing its base URL."""
import os
import sys
from playwright.sync_api import expect, sync_playwright


def review(page, base, touch):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base)
    get = page.locator
    get('#layer').select_option('figures')
    get('#stars').select_option(label='The Blessed Virgin Mary')
    expect(get('#cluster option[value^="Author · "]').first).to_be_attached(timeout=20000)

    def check_labels():
        active = get('#labels .current:visible')
        rows = get('#related button')
        ids = 'nodes=>nodes.map(n=>n.dataset.id||n.dataset.star)'
        assert set(active.evaluate_all(ids)) <= set(rows.evaluate_all(ids))
        assert get('#labels span:visible, .starGroup:visible').evaluate_all("""nodes=>{
          const boxes=nodes.map(n=>n.getBoundingClientRect())
          return boxes.every((a,i)=>boxes.slice(i+1).every(b=>
            a.right<=b.left||b.right<=a.left||a.top>=b.bottom||a.bottom<=b.top))
        }""")

    for person, total in [('The Blessed Virgin Mary', 64), ('The Son · Jesus Christ', 125)]:
        get('#stars').select_option(label=person)
        get('#reset').click()
        expect(get('#related button')).to_have_count(total)
        expect(get('#labels .highlight:visible')).to_have_count(1)
        groups = get('.starGroup:visible')
        expect(groups).to_have_count(9 if total == 64 else 13)
        assert groups.evaluate_all('nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)')
        assert sum(int(t.split(' · ')[-1]) for t in groups.all_text_contents()) == total
        check_labels()
        for step in range(3):
            get('#closer').click()
            if step == 1:
                expect(get('#skyState')).to_contain_text('Back for groups')
            check_labels()
        assert get('#labels .current:visible').count() > 0
        get('#reset').click()
        get('#skyNav [data-focus]').click()
        check_labels()
        get('#reset').click()
    get('#stars').select_option(label='The Blessed Virgin Mary')
    for axis in ['Book','Theme','Reading','Author']:
        get('#arrange').select_option(axis)
        expect(get('#related button')).to_have_count(64)
        check_labels()
        if axis == 'Theme':
            expect(get('.starGroup:visible')).to_have_count(10)
        assert get('.starGroup:visible').count() >= 2, axis
    button = get('.starGroup:visible').filter(has_text='Ephrem').first
    if touch:
        button.tap()
    else:
        button.click()
    check_labels()
    expect(get('#skyState')).to_contain_text('Ephrem')
    names = get('#labels .current:visible').all_text_contents()
    assert any(int(name.split(' · ')[0]) > 8 and ' · ' in name for name in names), names
    get('#skyNav [data-back]').click()
    expect(button).to_be_visible()
    full = get('#linkCount').inner_text()
    for prefix in ['Book', 'Author', 'Theme', 'Reading']:
        option = get(f'#cluster option[value^="{prefix} · "]').first
        get('#cluster').select_option(option.get_attribute('value'))
        assert get('#linkCount').inner_text() != full
        get('#cluster').select_option('')
        expect(get('#linkCount')).to_have_text(full)
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),
                                     args=['--enable-unsafe-swiftshader'])
        for width, height in [(320, 680), (393, 851), (1366, 820)]:
            touch = width < 600
            page = browser.new_page(viewport=dict(width=width, height=height),
                                    reduced_motion='reduce', has_touch=touch, is_mobile=touch)
            review(page, sys.argv[1], touch)
            page.close()
            print(width, 'passed')
        browser.close()
