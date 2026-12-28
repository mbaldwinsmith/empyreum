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
    get('#stars').select_option(label='The Virgin Mary')
    expect(get('#cluster option[value^="Author · "]').first).to_be_attached(timeout=20000)

    def check_labels():
        expect(get('#labels .highlight:visible')).to_have_count(1)
        active = get('#labels .current:visible')
        rows = get('#related button')
        expect(active).to_have_count(rows.count())
        ids = 'nodes=>nodes.map(n=>n.dataset.id||n.dataset.star).sort()'
        assert active.evaluate_all(ids) == rows.evaluate_all(ids)
        assert get('#labels span:visible').evaluate_all("""nodes=>{
          const boxes=nodes.map(n=>n.getBoundingClientRect())
          return boxes.every((a,i)=>boxes.slice(i+1).every(b=>
            a.right<=b.left||b.right<=a.left||a.top>=b.bottom||a.bottom<=b.top))
        }""")

    for person in ['The Virgin Mary', 'The Son · Jesus Christ']:
        get('#stars').select_option(label=person)
        get('#reset').click()
        for steps in [0, -2, 4, 3]:
            for _ in range(abs(steps)):
                get('#closer' if steps > 0 else '#farther').click()
            check_labels()
        target = get('#labels .direction:visible').first
        if touch:
            target.tap(force=True)
        else:
            target.click(force=True)
        expect(get('#skyPreview')).to_be_visible()
        get('#skyNav [data-back]').click()
        check_labels()
        get('#skyNav [data-focus]').click()
        check_labels()
        get('#nextLinks').click()
        check_labels()
    get('#reset').click()
    get('#stars').select_option(label='The Virgin Mary')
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
