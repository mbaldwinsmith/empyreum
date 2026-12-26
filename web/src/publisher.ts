import type { Network, Connection, Direction } from './network'
import type { Star } from './cosmos'
import type { Scripture } from './scripture'
import { Reader, type Place } from './reader'
import { endpoint, reference } from './places'
import { correction } from './correction'
import { basis } from './references'

export function attachPublisher(net:Network,scripture:Scripture) {
  const web=scripture.editions.find(e=>e.source.snapshot===net.publisher.snapshot)
  // Keep the separately pinned Golden Thread catalogue unchanged.
  if (web) web.references=[...web.references??[],...net.publisher.extra]
}

export function publisherEdges(net:Network,scripture:Scripture,base:Map<string,Star>,selected:string,
  code:string,level:number,mode:Direction,focus?:Reader) {
  const result=new Map<string,Connection>()
  const edition=scripture.editions.findIndex(e=>e.source.snapshot===net.publisher.snapshot)
  if (edition<0 || level===2 || (level && focus?.edition!==scripture.editions[edition])) return result
  const refs=scripture.editions[edition]!.references!
  function add(star:Star|undefined,out:boolean,index:number) {
    if (!star || (out?mode==='in':mode==='out')) return
    const other=star.id
    let edge=result.get(other)
    if (!edge) {
      edge={from:out?selected:other,to:out?other:selected,kind:'citation',
        published:{star,refs:new Set(),out:false,into:false}}
      result.set(other,edge)
    }
    edge.published!.refs.add(index)
    if (out) edge.published!.out=true
    else edge.published!.into=true
  }
  function chapter(id:string) {
    const p:Place={...endpoint(focus!,id),verse:null}
    const name=reference(scripture.editions,p)
    const sid=focus!.edition.books[p.book]!.chapters[p.chapter]!.verses[0]!.id
    return {id:sid,place:p,label:name}
  }
  for (const [a,b,index] of net.publisher.pairs) {
    if (code!==a && code!==b) continue
    if (level===0) {
      const prefix=scripture.editions[base.get(selected)!.place.edition]!.source.id+'/'
      if (a===code) add(base.get(prefix+b),true,index)
      if (b===code) add(base.get(prefix+a),false,index)
    } else {
      const ref=refs[index]!,source=chapter(ref.origin)
      for (const target of ref.targets) {
        const dest=chapter(target)
        if (source.id===selected) add(dest,true,index)
        if (dest.id===selected) add(source,false,index)
      }
    }
  }
  return result
}

export async function publisherPanel(panel:HTMLElement,net:Network,ids:Set<number>,
  scripture:Scripture,signal:AbortSignal,go:(p:Place)=>void) {
  const edition=scripture.editions.findIndex(e=>e.source.snapshot===net.publisher.snapshot)
  const area=document.createElement('section')
  panel.append(area)
  area.textContent='Checking publisher references…'
  try {
    await scripture.index(edition,signal)
    signal.throwIfAborted()
    const r=new Reader(scripture.editions,{edition,book:0,chapter:0,verse:null})
    const heading=document.createElement('h3')
    heading.textContent=r.edition.title+' · '+ids.size+' publisher references'
    const intro=document.createElement('p')
    intro.textContent='These citations open in their source edition. A reference may concern a name or variant reading. '+r.edition.source.credit
    area.replaceChildren(heading,intro)
    for (const index of ids) {
      const ref=r.edition.references![index]!
      const card=document.createElement('div')
      card.className='sourceRow'
      const note=document.createElement('small')
      note.textContent=(ref.method==='printed'?'Printed without a structured tag.':basis[ref.method])+' Printed reference · '+ref.printed
      card.append(note)
      for (const id of [ref.origin,...ref.targets]) {
        const p=endpoint(r,id)
        const b=document.createElement('button')
        b.textContent=reference(r.editions,p)
        b.onclick=()=>go(p)
        card.append(b,id===ref.origin?' → ':' ')
      }
      card.append(correction({id:ref.origin+'/'+index,revision:r.edition.source.snapshot,claim:ref.printed}))
      area.append(card)
    }
  } catch {
    if (!signal.aborted) area.textContent='Could not verify these references. Close and reopen to retry.'
  }
}
