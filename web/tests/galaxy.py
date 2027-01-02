"""Run against a packaged preview with CHROMIUM set to the browser executable."""
import os
import sys
from playwright.sync_api import sync_playwright, expect

def check(page, base):
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.goto(base+'?view=all')
    get=page.locator
    labels=get('.fieldName:visible')
    def tap(node):
        if page.viewport_size['width']<600:
            node.tap()
        else:
            node.click()
    def intact():
        assert get('.fieldName:visible,#fieldMark:visible,#verseNav,#fieldCamera,#versePreview:visible').evaluate_all("""nodes=>{
          const boxes=nodes.map(n=>n.getBoundingClientRect())
          return boxes.every((a,i)=>boxes.slice(i+1).every(b=>
            a.right<=b.left||b.right<=a.left||a.top>=b.bottom||a.bottom<=b.top))
        }""")
    expect(labels).to_have_count(10,timeout=20000)
    intact()
    for _ in range(5):
        tap(get('#fieldIn'))
        expect(get('#fieldMark')).to_be_visible()
        intact()
    expect(get('#fieldTitle')).to_have_text('Genesis 1:1')
    tap(get('#fieldReset'))
    for title in ('Gospels','Luke','Luke 1'):
        tap(page.get_by_role('button',name=title,exact=True))
        intact()
    expect(get('#fieldTitle')).to_have_text('Luke 1:1')
    tap(get('#fieldReset'))
    tap(get('#threadsToggle'))
    first=get('#threadList button').first
    expect(first).to_be_visible(timeout=35000)
    history=[]
    for i in range(5):
        expect(first).to_be_visible(timeout=35000)
        history.append(get('#fieldTitle').inner_text())
        links=get('#threadList button')
        tap(links.nth(min(i,links.count()-1)))
        expect(get('#fieldTitle')).not_to_have_text(history[-1])
    for title in reversed(history):
        tap(get('#verseNav [data-back]'))
        expect(get('#fieldTitle')).to_have_text(title)
        expect(first).to_be_visible(timeout=35000)
    tap(get('#threadsToggle'))
    for i in [1,2,0]:
        get('#fieldEdition').select_option(str(i))
        expect(labels).to_have_count(5 if i==1 else 10,timeout=25000)
        intact()
    assert not errors,errors

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader'])
    for width,height in [(320,680),(393,851),(1366,820)]:
        page=browser.new_page(viewport=dict(width=width,height=height),is_mobile=width<600,has_touch=width<600,reduced_motion='reduce')
        check(page,sys.argv[1])
        page.close()
        print(width,'passed')
    browser.close()
