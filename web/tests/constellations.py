"""Run against Pages with the browser harness in reading_journeys.py."""
from pathlib import Path
import json
from urllib.parse import quote


def check(page, base):
    data = json.loads((Path(__file__).resolve().parents[2] / 'sources/alpha/cosmos.json').read_text())
    for prefix, count in [('E', 54), ('M', 22), ('A', 20), ('B', 20), ('T', 20),
                        ('W', 28), ('D', 26), ('R', 20), ('L', 21), ('H', 20)]:
        items = [r for r in data['items'] if r.get('collection') and not r.get('figure') and r['title'].startswith(prefix)]
        assert len(items) == count
        root, = {r['collection'] for r in items}
        page.goto(base + '?view=connections&id=' + quote(root, safe=''))
        panel = page.locator('#panelBody')
        panel.get_by_text('Patristic readings · ' + str(count), exact=True).wait_for()
        assert panel.locator('details article button').count() == count
        item = items[0]
        panel.locator('details summary').first.click()
        button = panel.locator('details article button').first
        title = button.inner_text()
        assert title.replace('St ', '') == item['title']
        button.click()
        claim = panel.locator('.hist p').first.inner_text()
        assert claim.replace('St ', '') == item['claim']
        assert item['context'] in panel.inner_text().replace('St ', '')
        assert item['source'] in panel.locator('a').evaluate_all('aa=>aa.map(a=>a.href)')
        url = panel.get_by_text('Link to this connection').evaluate('el=>el.href')
        page.goto(url)
        claim = panel.locator('.hist p').first.inner_text()
        assert claim.replace('St ', '') == item['claim']
        panel.get_by_text(item['readings'][0][0], exact=True).first.click()
        page.locator('#reading').wait_for()
        page.locator('#refs').click()
        panel.get_by_text(title, exact=True).first.wait_for()
        page.locator('#dismiss').click()
        print(prefix, count, 'readings, source, link and reverse route passed', flush=True)


if __name__ == "__main__":
    import os, sys
    from playwright.sync_api import sync_playwright

    with sync_playwright() as pw:
        for graphics in (False, True):
            browser = pw.chromium.launch(
                executable_path=os.getenv("CHROMIUM"),
                args=(
                    ["--enable-unsafe-swiftshader"] if graphics else ["--disable-webgl"]
                ),
            )
            for width in (320, 1200):
                page = browser.new_page(viewport={"width": width, "height": 800})
                page.set_default_timeout(10000)
                check(page, sys.argv[1])
                print(
                    width,
                    "WebGL2",
                    page.evaluate(
                        "!!document.createElement('canvas').getContext('webgl2')"
                    ),
                    "passed",
                    flush=True,
                )
                page.close()
            browser.close()
