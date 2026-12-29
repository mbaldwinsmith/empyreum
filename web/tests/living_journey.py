"""Run with a staged Pages URL and optionally the owner's local calendar file."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def check(page, base, study=None):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base)
    page.wait_for_selector('#skyFind')

    def menu(key):
        if not page.is_visible(key):
            page.click('#menu')
        page.click(key)

    menu('#livingOpen')
    page.wait_for_selector('.lcStar')
    assert '2287' in page.locator('.lcFoot').inner_text()
    page.fill('.lcControls input', 'living Ark')
    first = page.locator('.lcStar').first
    first.click()
    page.get_by_text('Switch to this star', exact=True).wait_for()
    assert page.locator('.lcTop button').nth(1).is_disabled()
    first.click()
    reading = page.locator('.lcStar').filter(has_text='Revelation 11:19').first
    reading.click()
    page.locator('#workspace').wait_for()
    assert 'Revelation 11:19' in page.locator('#position').inner_text()
    page.click('#home')
    assert 'Mary, the living Ark' in page.locator('.lcStory h2').inner_text()
    reading.click()
    page.locator('.lcStory a[href*="/v/segment:"]').first.wait_for()
    assert '/v/segment:' in page.locator('.lcStory a').first.get_attribute('href')
    page.locator('.lcTop button').nth(1).click()
    assert 'Mary, the living Ark' in page.locator('.lcStory h2').inner_text()
    page.keyboard.press('Escape')
    menu('#year')
    group = page.locator('.feastCompare')
    group.locator('summary').click()
    pick = group.locator('select')
    pick.select_option('ascension')
    assert group.locator('.feastDate').count() == 3
    assert 'Boston' in group.inner_text() and 'Other US' in group.inner_text()
    pick.select_option('annunciation')
    assert '5 April 2027' in group.inner_text() and '25 March 2027' in group.inner_text()
    assert group.locator('a[href*="service="]').count() == 2
    field = group.locator('input')
    field.set_input_files({'name':'other.json','mimeType':'application/json','buffer':b'{}'})
    group.get_by_text('Unrecognised file', exact=False).wait_for()
    if study:
        field.set_input_files(study)
        group.get_by_text('25 local selections', exact=False).wait_for()
        links = []
        for i in range(10):
            pick.select_option(index=i)
            links.extend(group.locator('a[href^="#v1/"]').evaluate_all('a=>a.map(x=>x.hash)'))
            assert page.evaluate("document.querySelector('#panelBody').scrollWidth <= document.querySelector('#panelBody').clientWidth+1")
        assert len(links) == 76
        pick.select_option('easter')
        assert 'afternoon or evening only' in group.inner_text()
        pick.select_option('pentecost')
        assert group.locator('h4').count() == 3
        assert 'John 8:12' in group.inner_text()
        page.add_script_tag(path=str(Path(__file__).resolve().parents[1] / 'node_modules/axe-core/axe.min.js'))
        issues = page.evaluate("async()=> (await axe.run(document.querySelector('.feastCompare'))).violations.map(v=>v.id)")
        assert not issues, issues
        group.locator('button').click()
        assert not group.locator('a[href^="#v1/"]').count()
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        for width in [320, 1200]:
            page = browser.new_page(viewport={'width':width,'height':800})
            page.set_default_timeout(45000)
            check(page, sys.argv[1], sys.argv[2] if len(sys.argv)>2 else None)
            print(width, 'passed', flush=True)
            page.close()
        browser.close()
