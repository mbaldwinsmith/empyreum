import { endpoint, reference } from './places'
import type { Place, Reader } from './reader'

export const subjects = {
  revelation: ['Divine persons and revelation','#FFD76A','✦'],
  scripture: ['Scripture','#F6F4EC','●'],
  persons: ['Saints and biblical people','#83B8FF','◆'],
  fathers: ['Patristic writings','#C4A0FF','■'],
  attribution: ['Index attribution','#DEC3FF','◇'],
  council: ['Council documents','#73E7EB','▣'],
  creed: ['Creeds','#FFC080','✧'],
  collection: ['Reading room collections','#AED0FF','▤'],
  address: ['Index address without a verse jump','#C0C8D8','○'],
  worship: ['Sacraments and liturgy','#FF788A','✚'],
  creation: ['Creation and places','#58DBAA','▲'],
  theme: ['Theological themes','#FF9E50','⬡']
} as const
export const styles = { citation:'solid', liturgy:'double', interpretation:'dashed' } as const
export type Star = { id:string, label:string, place:Place }
export type Edge = { from:string, to:string, kind:keyof typeof styles }

// A preselected star (including one restored from the reader) is not a first tap.
// No timer: a reader can study the links before deciding to open the same star.
export function starTaps() {
  let pending:string|undefined
  return {
    reset() { pending=undefined },
    pick(id:string, twoStep:boolean, select:()=>void, activate:()=>void) {
      const open=!twoStep || pending===id
      pending=undefined
      if (open) return activate()
      select()
      pending=id
    }
  }
}

// Sample a volume by opaque identity. Adding a book or an edge cannot move another star.
export function position(id:string) {
  function seed(s:string) {
    let n=2166136261
    for (const c of s) n=Math.imul(n^c.charCodeAt(0),16777619)
    n=Math.imul(n^(n>>>16),0x7feb352d)
    return ((n^(n>>>15))>>>0)/4294967296
  }
  const angle=seed(id+'@')*2*Math.PI, radius=Math.sqrt(seed(id+'#'))
  return [radius*Math.cos(angle), radius*Math.sin(angle), (seed(id+'z')-.5)*1.1] as const
}
export function books(source:string, contents:[string,string][], edition:number, current=0) {
  const stars=new Map<string,Star>()
  let selected=''
  contents.forEach(([code,label],book)=>{
    const id=source+'/'+code
    stars.set(id,{id,label,place:{edition,book,chapter:0,verse:null}})
    if (book===current) selected=id
  })
  return {stars,edges:[] as Edge[],selected}
}

export function sky(r:Reader, level:number) {
  const {edition,book,chapter}=r.place
  const stars=new Map<string,Star>(), edges:Edge[]=[]
  const add=(id:string,label:string,place:Place)=>stars.set(id,{id,label,place})
  let selected=''
  if (level===0) return books(r.edition.source.id,r.edition.books.map(b=>[b.code,b.name]),edition,book)
  if (level===1) {
    r.book.chapters.forEach((c,i)=>{
      const id=c.verses[0]!.id
      add(id,r.book.name+' '+c.label,{edition,book,chapter:i,verse:null})
      if (i===chapter) selected=id
    })
  } else {
    selected=(r.selected??r.chapter.verses[0]!).id
    const local=new Set(r.chapter.verses.map(v=>v.id))
    const addVerse=(id:string)=>{
      if (stars.has(id)) return
      const place=endpoint(r,id)
      add(id,reference(r.editions,place),place)
    }
    local.forEach(addVerse)
    for (const ref of r.edition.references??[]) {
      for (const to of ref.targets) {
        if (!local.has(ref.origin)&&!local.has(to)) continue
        addVerse(ref.origin)
        addVerse(to)
        edges.push({from:ref.origin,to,kind:'citation'})
      }
    }
  }
  return {stars,edges,selected}
}

type Projected = {x:number,y:number,visible:boolean}

// Hit-test only visible links in screen pixels. Do not guess between coincident lines.
export function pickLines(lines:Edge[], dots:Map<string,Projected>, x:number,y:number,tolerance:number) {
  return lines.filter(({from,to})=>{
    const a=dots.get(from), b=dots.get(to)
    if (!a?.visible || !b?.visible) return false
    const dx=b.x-a.x, dy=b.y-a.y
    const t=((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy)
    return t>0 && t<1 && Math.hypot(x-a.x-t*dx,y-a.y-t*dy)<=tolerance
  })
}
