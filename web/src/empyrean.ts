import type { Star } from './cosmos'
import type { Member } from './guide'
import type { Place } from './reader'

export type Orbit = { radius:number, ids:string[], extra:boolean }
export type Rings = { bands:Orbit[], pages:Star[][], page:number, outer:Star[] }

// A profile entry may span several volumes, or share its volume with a later entry.
// Use the first occurrence for placement. Native book IDs remain the network keys.
export function bookOrder(stars:Map<string,Star>, source:string, rows:Member[]) {
  const ordered=new Map<string,Star>()
  for (const row of rows) {
    if (!row.included) continue
    for (const code of row.sources) {
      const id=source+'/'+code, star=stars.get(id)
      if (star) ordered.set(id,star)
    }
  }
  const extra=[...stars.values()].filter(s=>!ordered.has(s.id))
  return {local:[...ordered.values()],extra}
}

export function scope(stars:Map<string,Star>, place:Place, scale:number) {
  return [...stars.values()].filter(({place:p})=>p.book===place.book &&
    (scale===1 || p.chapter===place.chapter))
}

// Split dense chapter or verse skies into balanced, consecutive groups. The full
// address picker remains available. Show out-of-group neighbours on the rim.
export function rings(local:Star[],extra:Star[],selected:string,links:Star[],books=false):Rings {
  const size=books?local.length:Math.ceil(local.length/Math.max(1,Math.ceil(local.length/72)))
  const pages:Star[][]=[]
  for (let i=0;i<local.length;i+=size) pages.push(local.slice(i,i+size))
  const page=Math.max(0,pages.findIndex(group=>group.some(s=>s.id===selected)))
  const shown=pages[page]??[]
  const inside=new Set(shown.map(s=>s.id))
  const outer=[...new Map([...extra,...links].filter(s=>!inside.has(s.id)).map(s=>[s.id,s])).values()]
  const count=Math.ceil(Math.sqrt(shown.length/6))
  const bands:Orbit[]=[]
  // More stars fit on each successive ring. Read clockwise from the top.
  let start=0
  for (let i=0;i<count;i++) {
    const stop=Math.round(shown.length*(i+1)*(i+count+1)/(2*count*count))
    const radius=count===1?.71:.44+(.99-.44)*i/(count-1)
    bands.push({radius,ids:shown.slice(start,stop).map(s=>s.id),extra:false})
    start=stop
  }
  if (outer.length) bands.push({radius:1.14,ids:outer.map(s=>s.id),extra:true})
  return {bands,pages,page,outer}
}

export function orbitalPoint(radius:number, angle:number) {
  const y=radius*Math.cos(angle)
  return [radius*Math.sin(angle),y*Math.cos(.30),-y*Math.sin(.30)] as const
}

export function ringPositions(bands:Orbit[]) {
  const points=new Map<string,ReturnType<typeof orbitalPoint>>()
  for (const {radius,ids} of bands) {
    ids.forEach((id,i)=>points.set(id,orbitalPoint(radius,Math.PI*2*i/ids.length)))
  }
  return points
}
