// Each response contains the entire credited edition. Cache.put replaces one
// entry atomically after verification, so an interrupted update has no pointer
// or partial body to clean up.
export async function save(pack, cache, url, signal, request=fetch) {
  if(pack.listening && !/^[a-z][a-z0-9-]*$/.test(pack.key))throw Error('Invalid journey')
  const response=await request(pack.listening?'./'+pack.key+'.html':pack.trail?'./song.pack':'../scripture/'+pack.snapshot+'/read.html',{
    signal,redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'
  })
  if (!response.ok) throw Error('Unavailable')
  const bytes=await response.arrayBuffer()
  if (bytes.byteLength!==pack.size) throw Error('Incomplete')
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  const digest=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
  if (digest!==pack.sha) throw Error('Changed')
  signal.throwIfAborted()
  await cache.put(url,new Response(bytes,{headers:{
    'Content-Type':'text/html; charset=utf-8',
    'Cache-Control':'no-store',
    'X-Empyreum-Revision':digest,
    'X-Empyreum-Snapshot':pack.snapshot
  }}))
}

export function state(pack, response) {
  if (!response) return 'absent'
  if (response.headers.get('X-Empyreum-Snapshot')!==pack.snapshot) return 'superseded'
  return response.headers.get('X-Empyreum-Revision')===pack.sha?'saved':'older'
}

export async function start(packs) {
  const root=document.querySelector('section')
  const status=document.getElementById('status')
  const append=(parent,tag,text)=>{
    const el=document.createElement(tag)
    el.textContent=text
    parent.append(el)
    return el
  }
  const url=key=>new URL('./read-'+key+'.html',location.href).href
  // Keep in-flight cancellation and saved copies usable when the network changes.
  const connectivity=()=>document.body.classList.toggle('offline',!navigator.onLine)
  connectivity()
  addEventListener('online',connectivity)
  addEventListener('offline',connectivity)
  const withdrawn=new Set()
  async function reconcile() {
    if (!navigator.onLine) return
    try {
      const response=await fetch('./versions.json',{cache:'no-store',redirect:'error'})
      if(!response.ok)throw Error()
      const current=await response.json()
      if(current.version!==1 || !current.packs)throw Error()
      if(packs.some(p=>current.packs[p.key]!==p.sha) || Object.keys(current.packs).length!==packs.length){
        status.textContent='The catalogue has changed. Refresh to see available copies.'
        const cache=await caches.open('empyreum:offline:v1:'+new URL('./',location.href).href)
        for(const {pack,controls,feedback,updateLink} of rows){
          if(pack.trail && current.packs[pack.key]!==pack.sha){
            withdrawn.add(pack.key)
            updateLink?.()
            controls.replaceChildren()
            const saved=await cache.match(url(pack.key))
            if(saved?.headers.get('X-Empyreum-Revision')===pack.sha)await cache.delete(url(pack.key))
            feedback.textContent='This trail has changed or been withdrawn.'
          }
        }
        await navigator.serviceWorker.getRegistration().then(r=>r?.update())
      }
    } catch {status.textContent='Could not check for changes. Saved copies may be out of date.'}
  }
  const rows=packs.map(pack=>{
    const row=append(root,'article','')
    append(row,'h2',pack.title)
    if(pack.listening)append(row,'p',pack.description+' · '+Math.ceil(pack.size/1024)+' KB')
    else if(pack.trail)append(row,'p',pack.count+' passages · evidence and credits · '+Math.ceil(pack.size/1024)+' KB')
    else append(row,'p',pack.books+' books · '+pack.chapters.toLocaleString('en-GB')+' chapters · '+(pack.size/1e6).toFixed(1)+' MB')
    const notes=pack.addresses-pack.text
    if(!pack.trail)append(row,'p',pack.text.toLocaleString('en-GB')+' text entries'+
      (notes?' · '+notes+(notes===1?' address has':' addresses have')+' no running text.':''))
    const credit=append(row,'details','')
    append(credit,'summary','Source and reading rights')
    append(credit,'p',pack.credit)
    append(credit,'p','Source revision · '+pack.snapshot)
    const controls=append(row,'div','')
    let updateLink
    if(pack.listening){
      const link=append(row,'a','Open online')
      link.href='./'+pack.key+'.html'
      updateLink=()=>{link.hidden=!navigator.onLine || withdrawn.has(pack.key) || controls.dataset.saved==='yes'}
      updateLink()
      addEventListener('online',updateLink)
      addEventListener('offline',updateLink)
    }
    const feedback=append(row,'p','')
    feedback.setAttribute('role','status')
    if(pack.trail)return {pack,controls,feedback,updateLink}
    const file=append(row,'a','Download a separate HTML file')
    file.href='../scripture/'+pack.snapshot+'/read.html'
    file.download='Empyreum-'+pack.key+'.html'
    return {pack,controls,feedback}
  })
  try {
    if (!navigator.serviceWorker) throw Error()
    const registration=await navigator.serviceWorker.register('./worker.js',{scope:'./',updateViaCache:'none'})
    await navigator.serviceWorker.ready
    if (!registration.active) throw Error()
    const cache=await caches.open('empyreum:offline:v1:'+registration.scope)
    const describe=()=>{status.textContent=navigator.onLine?
      'Storage available. Updates are optional. Reload online to check for newer editions.':
      'Offline. Read saved copies here. Reconnect to save, update or download.'}
    describe()
    addEventListener('online',describe)
    addEventListener('offline',describe)
    for (const {pack,controls,feedback,updateLink} of rows) {
      const key=url(pack.key)
      async function draw(message='',focus=false) {
        const current=state(pack,await cache.match(key))
        controls.replaceChildren()
        if(withdrawn.has(pack.key)){
          feedback.textContent='This trail has changed or been withdrawn.'
          return
        }
        if (current==='saved'||(current==='older'&&!pack.trail)) {
          const a=append(controls,'a','Read saved copy')
          a.className='read'
          a.href=key
        }
        if(pack.listening){
          controls.dataset.saved=current==='saved'?'yes':'no'
          updateLink()
        }
        const labels={saved:'Saved · matches this catalogue.',older:pack.trail?'Update this trail before reading it.':'A newer reader is available. Your saved reader still works.',
          superseded:'The source has changed. Replace or remove this copy.',absent:'No copy saved here.'}
        feedback.textContent=message+' '+labels[current]
        if (current!=='saved') {
          const button=append(controls,'button',current==='absent'?'Save on this device':'Update saved copy')
          button.dataset.acquire=''
          button.onclick=async()=>{
            const abort=new AbortController()
            controls.replaceChildren()
            const stop=append(controls,'button','Cancel download')
            stop.onclick=()=>abort.abort()
            stop.focus()
            feedback.textContent='Downloading and checking the complete copy…'
            let result=''
            try {await save(pack,cache,key,abort.signal)}
            catch(e) {
              result=abort.signal.aborted?'Cancelled.':e.name==='QuotaExceededError'?
                'Not enough space. Free some storage and try again.':'Download could not be verified. Try again.'
            }
            if(pack.trail && !result){
              if(withdrawn.has(pack.key))await cache.delete(key)
              else await reconcile()
            }
            await draw(result,true)
          }
        }
        if (current!=='absent') {
          append(controls,'button','Remove saved copy').onclick=async()=>{
            if (!confirm('Remove '+pack.title+' from this offline library? Your notes and bookmarks will stay.')) return
            try {await cache.delete(key);await draw('',true)}
            catch {feedback.textContent='Could not remove this copy. Check browser storage.'}
          }
        }
        if (focus) controls.firstElementChild?.focus()
      }
      await draw()
    }
    addEventListener('online',reconcile)
    addEventListener('pageshow',reconcile)
    addEventListener('focus',reconcile)
    await reconcile()
    const obsolete=(await cache.keys()).filter(r=>!packs.some(p=>url(p.key)===r.url))
    if (obsolete.length) append(root,'button','Remove copies outside this catalogue').onclick=async()=>{
      if (!confirm('Delete the '+obsolete.length+' unlisted copies from this device?')) return
      await Promise.all(obsolete.map(r=>cache.delete(r)))
      location.reload()
    }
  } catch {
    status.textContent='Offline storage is unavailable here. You can still download a separate file while online.'
  }
}
