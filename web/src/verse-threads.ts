import {Reader} from './reader'
import {mask,neighbours,shard,type Network} from './network'
import type {Scripture} from './scripture'
import type {Address} from './verse-field'
import {reference} from './places'

export type Thread={index:number,label:string,out:boolean,into:boolean,source:Set<string>}

// Resolve by native line ID, never by offset or by matching translated titles.
export function verseThreads(s:Scripture,places:Address[],edition:number,net?:Network){
  const text=s.editions[edition]!
  const ids=places.map(p=>text.books[p.book]!.chapters[p.chapter]!.verses[p.verse]!.id)
  const lookup=new Map(ids.map((id,i)=>[id,i]))
  return async (chosen:number,signal:AbortSignal)=>{
    const r=new Reader(s.editions,places[chosen]!)
    const links=new Map<number,Thread>()
    function add(id:string,out:boolean,into:boolean,source:string){
      const i=lookup.get(id)
      if(i===undefined||i===chosen)return
      const item=links.get(i)??{index:i,label:reference(s.editions,places[i]!),out:false,into:false,source:new Set<string>()}
      item.out||=out;item.into||=into;item.source.add(source)
      links.set(i,item)
    }
    for(const note of text.references??[]){
      if(note.origin===ids[chosen])for(const target of note.targets)add(target,true,false,'Publisher')
      if(note.targets.includes(ids[chosen]!))add(note.origin,false,true,'Publisher')
    }
    const book=net?.books.findIndex(b=>b[1]===r.book.code)??-1
    const supported=!!net&&book>=0&&!!mask(net,text.source.snapshot)
    let failed=false
    if(supported)try{
      const rows=await shard(net,book,signal)
      signal.throwIfAborted()
      for(const g of neighbours(net,book,rows,r,2,'both'))add(g.star.id,!!g.out,!!g.into,'OpenBible')
    }catch{signal.throwIfAborted();failed=true}
    return {links:[...links.values()],failed,supported}
  }
}
