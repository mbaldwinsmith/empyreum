import { correction } from './correction'
import ThreadWorker from './thread.worker?worker&inline'
import type { Edge, Kind, Result } from './path'
import type { Scripture } from './scripture'
import type { Place } from './reader'
import { reference } from './places'

type Evidence = { text:string, links:[string,string][] }
type Claim = { origin:string, target:string, verb:string, wording:string, citation:string, credit:string, terms:string }
type Release = { release:string, claims:Claim[] }
const kinds:Kind[] = ['tag','parallel','editorial']

function graph(s:Scripture, claims:Claim[]) {
  const edges:Edge[] = []
  const evidence = new Map<string,Evidence>()
  function link(from:string,to:string,kind:Kind,source:Evidence,broad=false) {
    const id = edges.length.toString(36)
    edges.push({id,from,to,kind,broad})
    evidence.set(id,source)
  }
  for (const item of s.listings) {
    for (const r of item.references ?? []) {
      for (const target of r.targets) link(r.origin,target,'tag',{
        text:'Publisher’s reference · '+r.printed+' · '+item.source.credit,
        links:[[item.title+' · edition and terms',item.terms]]
      },r.targets.length>1)
    }
    for (const group of item.parallels ?? []) {
      // Groups are attached to each participant. Emit each unordered pair once.
      if (group[0]?.[0] !== item.source.id) continue
      group.forEach((a,i)=>group.slice(i+1).forEach(b=>link(a[1],b[1],'parallel',{
        text:'Same invocation in two editions. This does not imply identical wording.',
        links:[a,b].map(([edition,,label,source])=>[
          s.listings.find(x=>x.source.id===edition)!.title+' · '+label,source.split(' ')[0]!])
      })))
    }
  }
  for (const c of claims) link(c.origin,c.target,'editorial',{
    text:c.verb+' · '+c.wording+' · '+c.terms, links:[[c.credit,c.citation]]
  })
  const needed = new Set(edges.flatMap(e=>[e.from,e.to]))
  const places = new Map<string,Place>()
  s.editions.forEach((e,edition)=>e.books.forEach((b,book)=>b.chapters.forEach((c,chapter)=>
    c.verses.forEach((v,verse)=>{
      if (needed.has(v.id)) places.set(v.id,{edition,book,chapter,verse})
    }))))
  if (places.size!==needed.size) throw Error('Missing endpoint')
  return {edges,evidence,places}
}

function element<K extends keyof HTMLElementTagNameMap>(tag:K,text='') {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}

export function thread(panel:HTMLElement, s:Scripture, data:Release, hash:string,
  address:(hash:string,replace?:boolean)=>void, read:(place:Place)=>void, guided?:HTMLElement,selection?:Place,origin='') {
  const active = new AbortController()
  let worker:Worker|undefined
  panel.textContent = 'Checking the published address indexes…'
  Promise.all(s.listings.map((_,i)=>s.index(i,active.signal))).then(()=>{
    if (active.signal.aborted) return
    const {edges,evidence,places} = graph(s,data.claims)
    if (!edges.length) { panel.textContent='No public connections yet.'; return }
    const ids = [...places.keys()]
    function label(id:string) {
      const p=places.get(id)!
      return reference(s.editions,p)+' · '+s.listings[p.edition]!.title
    }
    const base='#t1/'+data.release+'/'
    const [a,b,bits] = hash.slice(base.length).split('/')
    const restored = hash.startsWith(base) && !!bits?.match(/^[01]{4}$/) &&
      !!ids[Number(a)] && !!ids[Number(b)]
    // Offer a real two-step example, independent of any particular book or edition.
    const outgoing=new Map<string,Edge>()
    for (const e of edges) if (e.kind==='tag' && e.from!==e.to) outgoing.set(e.from,e)
    const adjacent=new Set(edges.flatMap(e=>[e.from+'/'+e.to,e.to+'/'+e.from]))
    const first = edges.find(e=>{
      const step=outgoing.get(e.to)
      return e.kind==='tag' && step && step.to!==e.from && !adjacent.has(e.from+'/'+step.to)
    }) ?? edges[0]!
    const second = outgoing.get(first.to)
    const controls=element('div')
    controls.className='thread'
    const output=element('div')
    output.setAttribute('aria-live','polite')
    panel.replaceChildren(element('p','Trace up to six steps between verses with published links. A route shows how references connect. Interpret each step in context.'),controls,output)
    if (guided) {
      if(selection || hash)panel.append(guided)
      else panel.prepend(guided)
    }
    const choices=ids.map(id=>[id,label(id)] as const).sort((a,b)=>a[1].localeCompare(b[1],'en',{numeric:true}))
    function picker(title:string,id:string) {
      const select=element('select')
      const search=element('input')
      const box=element('label',title)
      search.type='search'
      search.placeholder='Filter by book, verse or edition'
      search.setAttribute('aria-label','Filter '+title.toLowerCase()+' verses')
      function fill() {
        const term=search.value.toLowerCase().trim()
        const previous=select.value || id
        const options=choices.filter(([,name])=>name.toLowerCase().includes(term))
        select.replaceChildren(...options.map(([key,name])=>new Option(name,key)))
        if (!options.length) select.append(new Option('No matching verses',''))
        else if (options.some(([key])=>key===previous)) select.value=previous
      }
      search.oninput=fill
      fill()
      box.append(select)
      controls.append(search,box)
      return select
    }
    const selected=selection && ids.find(id=>{
      const p=places.get(id)!
      return p.edition===selection.edition && p.book===selection.book && p.chapter===selection.chapter &&
        (selection.verse===null || (p.verse!==null && p.verse>=selection.verse && p.verse<=(selection.end??selection.verse)))
    })
    const neighbour=selected && (edges.find(e=>e.from===selected && e.to!==selected)?.to ??
      edges.find(e=>e.to===selected && e.from!==selected)?.from)
    if(selection){
      const name=reference(s.editions,selection)
      const note=element('p',selected?'Starting at '+label(selected)+' within '+name+'.':
        'No published thread endpoint in '+name+' in this edition. The verses below are an example. Choose your own or close to return to your reading.')
      note.setAttribute('role','status')
      controls.before(note)
    }
    const from=picker('From',restored?ids[Number(a)]!:selected??first.from)
    const to=picker('To',restored?ids[Number(b)]!:neighbour??second?.to??first.to)
    const flags=['Publisher references','Parallel passages','Reviewed commentary','Allow reverse steps'].map((title,i)=>{
      const box=element('label')
      const input=element('input')
      input.type='checkbox'
      input.checked=(i!==2 || !!data.claims.length) && (!restored || bits![i]==='1')
      box.append(input,title)
      if (i!==2 || data.claims.length) controls.append(box)
      return input
    })
    const submit=element('button','Trace thread')
    controls.append(submit)
    function passage(id:string) {
      const btn=element('button',label(id))
      btn.onclick=()=>read(places.get(id)!)
      return btn
    }
    function reset() {
      worker?.terminate()
      output.replaceChildren()
      if (location.hash.startsWith('#t1/')) address(origin,true)
    }
    controls.oninput=reset
    controls.onchange=event=>{ if (event.target instanceof HTMLSelectElement) reset() }
    function find(shared:string) {
      worker?.terminate()
      const start=from.value, end=to.value
      if (!start || !end) { output.textContent='Choose two matching verses.'; return }
      const key=base+[ids.indexOf(start),ids.indexOf(end),flags.map(f=>Number(f.checked)).join('')].join('/')
      output.textContent='Tracing…'
      function failed() { output.textContent='Could not start the route finder. Try reloading.' }
      try { worker=new ThreadWorker() } catch { failed(); return }
      worker.onerror=failed
      worker.onmessage=({data:result}:{data:Result})=>{
        worker?.terminate()
        const route=key+'/'+result.steps.map(step=>step.id).join('.')
        if (shared && (shared!==route || result.status!=='found')) {
          output.textContent='This thread is unavailable in this release. Trace a new route.'
          return
        }
        if (result.status!=='found') {
          output.textContent=result.status==='limit'?'Search limit reached. Try nearer passages.':'No route with these filters.'
          return
        }
        address(route)
        const copy=element('button','Copy thread link')
        copy.onclick=async()=>{
          const url=location.href.split('#')[0]+route
          try { await navigator.clipboard.writeText(url); copy.textContent='Copied' }
          catch {
            const field=element('input')
            field.readOnly=true
            field.value=url
            field.setAttribute('aria-label','Thread link')
            copy.replaceWith(field)
            field.select()
          }
        }
        const n=result.steps.length
        output.replaceChildren(element('h3',n?n+' step'+(n===1?'':'s'):'Same verse · no steps needed'),copy,element('p','Start'),passage(start))
        result.steps.forEach(({id,next,reverse},i)=>{
          const e=edges[parseInt(id,36)]!
          const info=evidence.get(id)!
          const relation=e.kind==='parallel'?'Parallel passage':(e.kind==='tag'?'Publisher reference':'Reviewed connection')+(reverse?' · followed in reverse':'')
          const details=element('details')
          details.append(element('summary','Source · '+relation),element('p',info.text))
          if (e.kind==='tag') {
            const origin=passage(e.from)
            origin.textContent='Open citing verse · '+label(e.from)
            details.append(origin)
          }
          for (const [name,url] of info.links) {
            const anchor=element('a',name+' ↗')
            anchor.href=url
            anchor.target='_blank'
            anchor.rel='noreferrer'
            anchor.className='citation'
            details.append(anchor)
          }
          details.append(correction({id:'edge/'+id,revision:data.release,
            claim:label(e.from)+' → '+label(e.to)+' · '+info.text}))
          output.append(element('h3','Step '+(i+1)),passage(next),details)
        })
        if(shared || document.activeElement===submit || selection){
          output.tabIndex=-1
          output.focus({preventScroll:true})
          output.scrollIntoView({block:'start'})
        }
      }
      worker.postMessage({edges,start,end,kinds:kinds.filter((_,i)=>flags[i]!.checked),backwards:flags[3]!.checked})
    }
    submit.onclick=()=>find('')
    if (hash && !restored) output.textContent='This thread is unavailable in this release. Trace a new route.'
    else if (!selection || selected) find(hash)
  }).catch(()=>{ if (!active.signal.aborted) panel.textContent='The address indexes could not be checked. Reconnect and try again.' })
  return ()=>{ active.abort(); worker?.terminate() }
}
