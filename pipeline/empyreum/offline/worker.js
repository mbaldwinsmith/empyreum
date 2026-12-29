// This worker controls only /offline/. No network response is cached implicitly.
const editions=/*editions*/
const shell=/*shell*/
const base=self.registration.scope
const unavailable=()=>new Response('<meta charset="utf-8"><p>Saved edition unavailable. This copy may have changed or been removed. <a href="./">Open offline library</a></p>',
  {status:404,headers:{"Content-Type":"text/html; charset=utf-8"}})
const readers=new Map(editions.map(p=>[new URL('read-'+p.key+'.html',base).href,p]))
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  // Retire the withdrawn recording without affecting other packs or bookmarks.
  try {
    const cache=await caches.open('empyreum:offline:v1:'+base)
    for(const [url,pack] of readers){
      if(!pack.listening)continue
      const saved=await cache.match(url)
      if(saved?.headers.get('X-Empyreum-Revision')==='08ab97b70e224ec803db07d62a4de4fb162f87e56d660c562171d1ef635de35d')
        await cache.delete(url)
    }
  } finally {await self.clients.claim()}
})()))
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
  if (!pack) {
    if(target.href.startsWith(base) && /^read-[\w.-]+\.html$/.test(target.href.slice(base.length)))
      event.respondWith(Promise.resolve(unavailable()))
    return
  }
  event.respondWith((async()=>{
    try {
      const cache=await caches.open('empyreum:offline:v1:'+base)
      const page=await cache.match(target.href)
      if (page && page.headers.get('X-Empyreum-Snapshot')===pack.snapshot) {
        if (!pack.trail) return page
        // A stale open library must not resurrect a withdrawn interpretation.
        if (page.headers.get('X-Empyreum-Revision')!==pack.sha) throw Error('Superseded')
        let response
        try {response=await fetch(base+'versions.json',{cache:'no-store',redirect:'error'})}
        catch {return page}
        if(response.ok){
          const current=await response.json()
          if(current.version===1 && current.packs[pack.key]===pack.sha)return page
          const saved=await cache.match(target.href)
          if(saved?.headers.get('X-Empyreum-Revision')===pack.sha) await cache.delete(target.href)
        }
      }
    } catch {}
    return unavailable()
  })())
})
