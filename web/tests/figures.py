"""Run against the full staged Pages site with CHROMIUM set to the browser executable."""
from pathlib import Path
import json
import os
import sys

from playwright.sync_api import sync_playwright, expect

routes = json.loads((Path(__file__).resolve().parents[1] / 'src/figure-routes.json').read_text())


def check(page, base, complete=False):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base)
    page.locator('#readStar').wait_for()
    assert not page.locator('dialog[open]').count()
    page.locator('#peopleOpen').click()
    rows = page.locator('.personRows button')
    assert rows.count() == len(routes['people'])
    search = page.locator('.personDirectory input')
    search.fill('Jesus')
    assert 'Jesus Christ' in rows.first.inner_text()
    search.fill('Mary')
    assert rows.first.inner_text() == 'The Blessed Virgin Mary'
    rows.first.click()
    orbit = page.locator('.figureOrbit button')
    cards = page.locator('.figureCards button')
    orbit.nth(1).click()
    ark = cards.filter(has_text='Mary, the living Ark').first
    ark.press('Enter')
    evidence = page.locator('.figureEvidence')
    expect(evidence).to_contain_text('John of Damascus')
    evidence.locator('button').first.press('Enter')
    expect(ark).to_be_focused()
    orbit.first.click()
    page.locator('.figurePage button').last.click()
    cards.filter(has_text='Wedding at Cana').click()
    expect(page.locator('#heading')).to_contain_text('John 2')
    page.locator('#returnFigure').click()
    expect(page.locator('.figurePage')).to_contain_text('9–12')
    page.locator('.figureTop').get_by_text('Star map', exact=True).click()
    assert page.locator('#stars').input_value() == 'mary'
    page.locator('#readStar').click()
    expect(page.locator('.figurePage')).to_contain_text('9–12')
    page.keyboard.press('Escape')
    page.locator('#skyFind').click()
    page.locator('.universalSearch input').fill('Virgin Mary')
    page.keyboard.press('Enter')
    page.locator('.figurePin').first.click()
    expect(page.locator('.figureSky h2')).to_have_text('The Blessed Virgin Mary')
    page.keyboard.press('Escape')
    if complete:
        # Every address must resolve against this release, including the end of each span.
        result = page.evaluate("""async data=>{
          const item=JSON.parse(document.querySelector('#scripture').textContent)
              .find(x=>x.source.snapshot===data.snapshot && x.source.id===data.edition)
          const url='./scripture/'+item.source.snapshot.split(':')[1]+'/index.json'
          const response=await fetch(url)
          const index=await response.json()
          const chapters=index.flatMap(([,name,,rows])=>rows.map(([n,vs])=>[name+' '+n,vs]))
          return data.people.flatMap(person=>person.paths.filter(p=>!chapters.some(([title,vs])=>{
             const a=vs.findIndex(v=>v[0]===p.first),b=vs.findIndex(v=>v[0]===p.last)
             return a>=0&&b>=a&&!vs[a][2]&&!vs[b][2]&&p.label===title+':'+vs[a][1]+(a===b?'':'–'+vs[b][1])
          })).map(p=>[person.name,p.label]))
        }""", routes)
        assert not result, result
        stars = page.locator('#stars')
        for person in routes['people']:
            stars.select_option(person['id'])
            assert stars.input_value() == person['id']
            page.locator('#readStar').click()
            expect(page.locator('.figureSky h2')).to_have_text(stars.locator('option:checked').inner_text())
            expect(orbit).to_have_count(4)
            for i in range(4):
                orbit.nth(i).click()
                assert cards.count() > 0
                assert page.locator('#living').evaluate('e=>e.scrollWidth <= e.clientWidth+1')
            page.keyboard.press('Escape')
        print(len(routes['people']), 'profiles,', sum(len(p['paths']) for p in routes['people']), 'passages')
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        for width in [320, 1280]:
            page = browser.new_page(viewport={'width':width, 'height':800})
            page.set_default_timeout(10000)
            check(page, sys.argv[1], width == 320)
            print(width, 'passed')
            page.close()
        browser.close()
