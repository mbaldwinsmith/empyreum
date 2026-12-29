"""Run against staged Pages as for figures.py. Count rendered paths, not just labels."""
import os
import sys

from playwright.sync_api import sync_playwright


def check(page, base):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""(() => {
      const proto = CanvasRenderingContext2D.prototype
      const {clearRect,lineTo,drawImage} = proto
      // The software renderer draws one sprite per navigable star.
      proto.drawImage = function(...args) {
        if(this.canvas.id==='space') window.starCount++
        return drawImage.apply(this,args)
      }
      proto.clearRect = function(...args) {
        if(this.canvas.id==='space') window.starCount=0
        if(this.canvas.parentElement?.id==='labels') window.skyLines={all:[]}
        return clearRect.apply(this,args)
      }
      proto.lineTo = function(x,y) {
        if(this.canvas.parentElement?.id==='labels'){
          const end=x+','+y
          skyLines.all.push(end)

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
    page.wait_for_function("""() => window.skyLines?.all.length &&
      !document.querySelector('#figureFilters small').textContent""")
    results = page.evaluate("""() => {
      const stars=document.querySelector('#stars'), filter=document.querySelector('#figureCategory')
      const list=document.querySelector('#related')
      const select=(el,value)=>{el.value=value;el.dispatchEvent(new Event('change'))}
      let total=0
      for(const person of [...stars.options]){
        select(stars,person.value)
        const counts=[...filter.options].map(o=>Number(o.textContent.split(' · ').pop()))
        if(counts[0]!==counts.slice(1).reduce((a,b)=>a+b,0))throw Error(person.value)
        const ids=new Set([...list.children].map(b=>b.dataset.star))
        if(ids.size!==counts[0]||list.children.length!==counts[0]||
           new Set(skyLines.all).size<counts[0])throw Error(person.value+' missing reference')
        if(window.starCount!==ids.size+1)throw Error(person.value+' unexpected star count '+window.starCount)
        total+=ids.size
        if(person.value==='mary'){
          for(const [i,count] of counts.slice(1).entries()){
            if(!count)continue
            select(filter,String(i))
            if(new Set(skyLines.all).size<count||list.children.length!==count||window.starCount!==count+1)
              throw Error('Filter '+i)
          }
          select(filter,'')
        }
      }
      return [stars.length,total]
    }""")
    assert not errors, errors
    print(*results, 'figures and references verified')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        for width in (1366, 393):
            page = browser.new_page(viewport={'width': width, 'height': 850}, has_touch=width < 600, reduced_motion='reduce')
            check(page, sys.argv[1])
            page.close()
        browser.close()
