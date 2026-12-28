"""Exercise actual word wrapping, not just overflow. Run like reading_journeys.py."""
import os
import sys
from playwright.sync_api import sync_playwright

SIZES = [(320, 680), (360, 780), (431, 840), (568, 320), (640, 360),
         (704, 720), (705, 720), (768, 1024), (820, 1024), (1024, 720),
         (1056, 720), (1057, 720), (1366, 850)]


def resize(page, width, height, root):
    page.set_viewport_size(dict(width=width, height=height))
    page.evaluate("""async px => {
        document.documentElement.style.fontSize = px + 'px'
        await document.fonts.ready
        for (let i=0; i<3; i++) await new Promise(requestAnimationFrame)
    }""", root)


def intact(page, selector):
    # A narrow flex item may have zero overflow even if each character occupies its own line.
    failures = page.locator(selector).evaluate_all(r"""els => {
        const broken = []
        for (const el of els) {
            if (!el.offsetWidth) continue
            for (const node of el.childNodes) {
                if (node.nodeType !== Node.TEXT_NODE) continue
                for (const m of node.textContent.matchAll(/[\p{L}]{3,}/gu)) {
                    const range = new Range()
                    range.setStart(node, m.index)
                    range.setEnd(node, m.index + m[0].length)
                    const lines = new Set([...range.getClientRects()].map(r => Math.round(r.top)))
                    if (lines.size > 1) broken.push([el.id || el.nodeName, m[0], lines.size])
                }
            }
        }
        return broken
    }""")
    assert not failures, (page.viewport_size, failures)


def check(page, base):
    page.goto(base + '?view=figures&id=mary')
    page.wait_for_function("document.querySelector('#stars')?.value === 'mary'")
    heading = page.locator('#networkTools h2')
    for width, height in SIZES:
        for root in (16, 24, 32):
            resize(page, width, height, root)
            intact(page, '.skyHead h1, #layouts button, #networkTools h2, #linkCount')
            assert heading.is_visible()
            assert heading.evaluate('e => e.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(e).lineHeight))')
            sky = page.locator('#space').bounding_box()
            assert sky and sky['width'] >= 188 and sky['height'] >= 90, (width, root, sky)
            prev, nxt = (page.locator('#'+key).bounding_box() for key in ['prevLinks', 'nextLinks'])
            assert prev and nxt and abs(prev['y'] - nxt['y']) < 1, (width, root, prev, nxt)
            assert page.locator('#dock').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    page.click('#nextLinks')
    assert '9–' in page.locator('#linkCount').inner_text()
    page.click('#prevLinks')
    assert '1–' in page.locator('#linkCount').inner_text()
    print('Figure heading, map and pagination passed at', len(SIZES) * 3, 'sizes')

    resize(page, 1366, 850, 16)
    page.click('#openHistory')
    page.get_by_text('Writings', exact=True).first.click()
    page.wait_for_selector('.hist form')
    for width, height in SIZES[::3]:
        for root in (16, 32):
            resize(page, width, height, root)
            intact(page, '.hist form small,.hist form button')
            assert page.locator('.hist form select').first.evaluate('e=>e.clientWidth>=150')
    page.keyboard.press('Escape')
    resize(page, 1366, 850, 16)
    page.click('#year')
    menu = page.get_by_label('Calendar', exact=True)
    menu.wait_for()
    for i in range(menu.locator('option').count()):
        menu.select_option(index=i)
        for width, height, root in [(320, 680, 16), (320, 680, 32), (1366, 850, 16)]:
            resize(page, width, height, root)
            collisions = page.locator('.year-wheel').evaluate("""wheel => {
                const rects=[...wheel.children].map(el=>el.getBoundingClientRect())
                return rects.some((a,i)=>rects.slice(i+1).some(b=>
                    Math.min(a.right,b.right)>Math.max(a.left,b.left) &&
                    Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)))
            }""")
            assert not collisions, (i,width,root)
    print('Writings and calendar targets passed')
    page.keyboard.press('Escape')
    panel = page.locator('#appearancePanel')
    panel.evaluate('el => el.showModal()')
    for width, height in SIZES:
        for root in (16, 24, 32):
            resize(page, width, height, root)
            intact(page, '#appearanceTitle, #appearancePanel header button')
            assert panel.evaluate('el => el.scrollWidth <= el.clientWidth + 1')
    panel.get_by_role('button', name='Done').click()
    assert not panel.is_visible()
    print('Reading appearance passed at 39 sizes')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        check(browser.new_page(), sys.argv[1])
        browser.close()
