"""Run against the local HTML review, without fetching content from publishers."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright
url=Path(sys.argv[1]).resolve().as_uri()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    for width in [320,393,1440]:
        page=browser.new_page(viewport={'width':width,'height':852})
        errors=[]
        page.on('pageerror',lambda exc: errors.append(str(exc)))
        page.context.set_offline(True)
        page.goto(url+'#date=2027-01-10&service=catholic')
        page.get_by_text('Compare related celebrations').click()
        page.locator('details[open]').get_by_text('Open Orthodox Church in America').click()
        assert '6 January' in page.locator('h1').inner_text()
        page.get_by_text('Return to Roman Catholic').click()
        page.get_by_text('Today’s Cosmos').click()
        page.locator('svg g').first.click()
        page.get_by_text('← Readings').click()
        page.locator('svg').wait_for(state='visible',timeout=3000)
        page.get_by_label('Next day').click()
        assert page.evaluate('document.activeElement.ariaLabel')=='Next day'
        result=page.evaluate("""()=>{
          let count=0,missing=0,verses=0
          for(const r of rows){
            go(r.date,r.service)
            if(document.documentElement.scrollWidth>innerWidth)throw Error(r.date)
            for(const [i,[role,ref,parts]] of r.readings.entries()){
              go(r.date,r.service,i)
              if(document.querySelector('h1').innerText!==ref||document.documentElement.scrollWidth>innerWidth)throw Error(ref)
              if(!parts.length)missing++
              count++
              verses+=document.querySelectorAll('sup').length
            }
          }
          return [count,missing,verses]
        }""")
        assert result in ([205,28,1962],[3823,328,42427],[3979,236,45602]) and not errors,(errors,result)
        if result[0]==3979:
            assert page.evaluate('''()=>{
              let selections=0
              for(const r of rows)for(const [n,options] of Object.entries(r.choices||{})){
                go(r.date,r.service,+n)
                for(const [i,[label,parts]] of options.entries()){
                  document.querySelectorAll('button[aria-pressed]')[i].click()
                  if(document.querySelectorAll('sup').length!==parts.reduce((a,p)=>a+p[2].length,0))throw Error(label)
                  if(document.documentElement.scrollWidth>innerWidth)throw Error('overflow '+label)
                  selections++
                }
              }
              return selections
            }''')==226
            assert not errors,errors
        print(width,result)
        page.close()
    browser.close()
