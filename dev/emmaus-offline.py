"""Add an isolated, opt-in local cache to a disposable Emmaus review build."""
from pathlib import Path
import hashlib,json,sys
site=Path(sys.argv[1])
index=site/'index.html'
html=index.read_text()
if 'name="emmaus-local"' not in html or not (site/'emmaus.html').is_file():
    raise ValueError('Expected disposable review site')
if 'emmaus-sw.js' not in html:
    html=html.replace('</body>',"""<script>
if(['127.0.0.1','localhost'].includes(location.hostname)&&'serviceWorker' in navigator)
  navigator.serviceWorker.register('./emmaus-sw.js').catch(console.error)
</script></body>""")
    index.write_text(html)
files=['index.html','emmaus.html']+[str(p.relative_to(site)) for pattern in ('assets/*.js','assets/*.css','scripture/*/index.json') for p in sorted(site.glob(pattern))]
pin=hashlib.sha256()
for f in files:
    pin.update((site/f).read_bytes())
worker="""const files=FILES
const prefix='emmaus-review-'+self.registration.scope+'-'
const key=prefix+'VERSION'
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==key)await caches.delete(k)
 await clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||!u.href.startsWith(self.registration.scope))return
 const path=u.pathname.slice(new URL(self.registration.scope).pathname.length)||'index.html'
 if(!files.includes(path))return
 e.respondWith(caches.open(key).then(async c=>(await c.match(path))||fetch(e.request)))
})
"""
(site/'emmaus-sw.js').write_text(worker.replace('FILES',json.dumps(files)).replace('VERSION',pin.hexdigest()))
