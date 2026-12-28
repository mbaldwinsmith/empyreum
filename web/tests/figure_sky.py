"""Run against staged Pages as for figures.py. Count rendered paths, not just labels."""
import os
import sys

from playwright.sync_api import sync_playwright


def check(page, base):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""(() => {
      const proto = CanvasRenderingContext2D.prototype
      const {clearRect,lineTo} = proto
      proto.clearRect = function(...args) {
        if(this.canvas.id==='space') window.skyLines={all:[],gold:[]}
        return clearRect.apply(this,args)
      }
      proto.lineTo = function(x,y) {
        if(this.canvas.id==='space'){
          const end=x+','+y
          skyLines.all.push(end)
          if(this.strokeStyle==='#ffcd71')skyLines.gold.push(end)
        }
        return lineTo.call(this,x,y)
      }
    })()""")
    # A failed index must leave base readings available without a retry loop.
    blocked = []
    def offline(route):
        blocked.append(route.request.url)
        route.abort()
    page.route('**/scripture/*/index.json', offline)
    page.goto(base+'?view=figures&id=mary')
    retry = page.get_by_role('button', name='Retry links', exact=True)
    retry.wait_for()
    assert page.locator('#related button').count() > 0
    assert len(blocked) == 1
    page.unroute('**/scripture/*/index.json', offline)
    retry.click()
    page.wait_for_function("""() => window.skyLines?.gold.length &&
      !document.querySelector('#figureFilters small').textContent""")
    results = page.evaluate("""() => {
      const stars=document.querySelector('#stars'), filter=document.querySelector('#figureCategory')
      const next=document.querySelector('#nextLinks'), list=document.querySelector('#related')
      const select=(el,value)=>{el.value=value;el.dispatchEvent(new Event('change'))}
      let pages=0
      for(const person of [...stars.options]){
        select(stars,person.value)
        const counts=[...filter.options].map(o=>Number(o.textContent.split(' · ').pop()))
        if(counts[0]!==counts.slice(1).reduce((a,b)=>a+b,0))throw Error(person.value)
        const initial=new Set(skyLines.all)
        const seen=new Set()
        for(let i=0;i<counts[0];i+=8){
          const size=Math.min(8,counts[0]-i)
          if(initial.size!==counts[0]||skyLines.all.length!==counts[0]||
            skyLines.all.some(x=>!initial.has(x))||skyLines.gold.length!==size||
            list.children.length!==size||!list.firstChild.textContent.startsWith((i+1)+' · '))
              throw Error(person.value+' page '+i)
          skyLines.gold.forEach(x=>seen.add(x))
          pages++
          if(i+size<counts[0])next.click()
        }
        if(seen.size!==initial.size)throw Error(person.value+' highlights')
        if(person.value==='mary'){
          for(const [i,count] of counts.slice(1).entries()){
            if(!count)continue
            select(filter,String(i))
            if(skyLines.all.length!==count||skyLines.gold.length!==Math.min(count,8))
              throw Error('Filter '+i)
          }
          select(filter,'')
        }
      }
      return [stars.length,pages]
    }""")
    assert not errors, errors
    print(*results, 'figures and pages verified')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        check(browser.new_page(), sys.argv[1])
        browser.close()
