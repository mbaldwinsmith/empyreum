"""Exercise the public date fallback and check that private review files stay outside dist."""
from pathlib import Path
import os, subprocess,tempfile
from playwright.sync_api import sync_playwright
web=Path(__file__).resolve().parents[1]
dist=web/'dist'
assert (dist/'index.html').is_file()
for p in dist.rglob('*'):
    if not p.is_file():continue
    assert not p.name.startswith('emmaus')
    assert not any(t in p.read_bytes() for t in (b'/*PACK*/',b'Annual review ',b'Open study parallel',b'Provisional Gospel',b'const [rows,prompts,groups]'))
assert b'<meta name="emmaus-local"' not in (dist/'index.html').read_bytes()
with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
    bundle=Path(temp)/'public.js'
    subprocess.run([str(web/'node_modules/.bin/esbuild'),'src/supplement.ts','--bundle','--global-name=fixture','--loader:.ts=ts','--loader:=text','--outfile='+str(bundle)],cwd=web,check=True)
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    for width in (320,393,1440):
        page=browser.new_page(viewport={'width':width,'height':850})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content('<main></main>')
        page.add_script_tag(path=str(bundle))
        assert not errors,errors
        page.evaluate("""()=>{
          const uses=['A','B'].map(rite=>({rite,jurisdiction:'Fixture',services:[],basis:'civil',cycle:'sample'}))
          fixture.supplement(document.querySelector('main'),{calendar:uses,texts:[]},
            {...fixture.initial(),date:'2027-11-02'},undefined,true)
        }""")
        page.get_by_label('Calendar',exact=True).select_option('1')
        assert page.get_by_label('Civil date').input_value()=='2027-11-02'
        assert page.locator('a[href="https://www.oca.org/readings/daily/2027/11/02"]').count()==1
        assert page.locator('a[href*="liturgyoffice.org.uk"]').count()>=1
        assert page.locator('a[href*="services-daily-prayer"]').count()==1
        assert not errors,errors
        print(width,'public source fallback passed')
        page.close()
    browser.close()
