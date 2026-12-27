// This worker controls only /offline/. No network response is cached implicitly.
const editions=/*editions*/
const shell=/*shell*/
const base=self.registration.scope
const readers=new Map(editions.map(p=>[new URL('read-'+p.key+'.html',base).href,p]))
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
  const request=event.request
  if (request.method!=='GET'||request.mode!=='navigate') return
  const target=new URL(request.url)
  target.hash=''
  target.search=''
  if (target.href===base||target.href===base+'index.html') {
    event.respondWith((async()=>{
      try {
        const current=await fetch(request,{cache:'no-store',redirect:'error'})
        if (current.ok) return current
      } catch {}
      return new Response(shell,{headers:{'Content-Type':'text/html; charset=utf-8'}})
    })())
    return
  }
  const pack=readers.get(target.href)
  if (!pack) return
  event.respondWith((async()=>{
    try {
      const cache=await caches.open('empyreum:offline:v1:'+base)
      const page=await cache.match(target.href)
      if (page && page.headers.get('X-Empyreum-Snapshot')===pack.snapshot) return page
    } catch {}
    return new Response('<meta charset="utf-8"><p>Saved edition unavailable. <a href="./">Open offline library</a></p>',
      {status:404,headers:{'Content-Type':'text/html; charset=utf-8'}})
  })())
})
