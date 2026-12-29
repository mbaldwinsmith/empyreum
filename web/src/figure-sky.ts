import {position} from './cosmos'
import {branches,type Person} from './figures'
import type {Connection} from './connections'
import type {Scripture} from './scripture'

export type Reading={interpretation?:Connection,hash:string,label:string,detail:string,credit:string}
export const categories=['Scripture','Typology & themes','Tradition','Worship']
export function figureGroups(base:Reading[],p:Person|undefined,s:Scripture,records:Connection[]){
  const scripture=base.filter(r=>!r.interpretation)
  const typed=base.filter(r=>r.interpretation&&r.interpretation.kind!=='fathers')
  const fathers=base.filter(r=>r.interpretation?.kind==='fathers')
  if(!p)return [scripture,typed,fathers,[]]
  const {typology,tradition,worship,reason}=branches(p,s,records)
  const seen=new Set(base.map(r=>r.hash))
  const additional=(items:Connection[])=>items.flatMap(c=>{
    if(seen.has(c.id))return []
    seen.add(c.id)
    return [{interpretation:c,hash:c.id,label:c.title,detail:reason(c),credit:c.citation}]
  })
  return [scripture,[...typed,...additional(typology)],[...fathers,...additional(tradition)],additional(worship)]
}

// Distribute consecutive readings across the sky. Keep the rest of the directory
// around the rim so that it remains selectable without obscuring the spokes.
export function figureLayout(centre:string,refs:string[],directory:string[]):typeof position {
  const slots=new Map<string,ReturnType<typeof position>>([[centre,[0,0,0]]])
  refs.forEach((id,i)=>{
    const a=i*Math.PI*(3-Math.sqrt(5))-.6
    const r=Math.sqrt(.265+.415*(i+.5)/refs.length)
    slots.set(id,[r*Math.cos(a),r*Math.sin(a),position(id)[2]*.32])
  })
  const others=directory.filter(id=>id!==centre)
  others.forEach((id,i)=>{
    const a=2*Math.PI*(i+.5)/others.length
    const r=i%2 ? .96 : 1.09
    slots.set(id,[r*Math.cos(a),r*Math.sin(a),-.24])
  })
  return id=>slots.get(id)??position(id)
}

// Two short arcs leave space for a long central title at the opening zoom.
// Keep the order stable so the numbered list also locates each star.
export function writerLayout(centre:string,refs:string[]):typeof position {
  const slots=new Map<string,ReturnType<typeof position>>([[centre,[0,0,0]]])
  const split=Math.ceil(refs.length/2)
  refs.forEach((id,i)=>{
    const top=i<split
    const count=top?split:refs.length-split
    const j=top?i:i-split
    const x=count===1?0:(j-(count-1)/2)*Math.min(.82,1.72/(count-1))
    const y=Math.max(.43,.46+.32*Math.cos(x*1.72)+(j%2?-.12:.03))
    slots.set(id,[x,y*(top?1:-1),position(id)[2]*.16])
  })
  return id=>slots.get(id)??position(id)
}
