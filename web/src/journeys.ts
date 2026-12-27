import type { Place } from './reader'
import type { Packet } from './supplement'
import type { Archive, Unit } from './history'
import earlyPin from './early-pin.json'
import historyPin from './history-pin.json'

// Only the original pinned calendar uses positional keys. Later additions
// come from the connections catalogue and carry their own stable IDs.
export function serviceKey(data:Packet,calendar:number,selected:number) {
  const s=data.calendar[calendar]!.services[selected]!
  return s.id??[earlyPin.sha256,calendar,selected].join('.')
}

export function serviceTarget(data:Packet,key:string,passage?:string) {
  const matches=data.calendar.flatMap((use,calendar)=>use.services.flatMap((s,selected)=>
    serviceKey(data,calendar,selected)===key &&
    (passage===undefined || s.passages.some(p=>p.links.some(l=>l.hash===passage)))
      ? [{calendar,selected}]:[]))
  return matches.length===1?matches[0]:undefined
}

export function readingLink(key:string,hash:string,history=false) {
  return '?fromService='+encodeURIComponent(key)+(history?'&reception':'')+hash
}

// Digest identifies the writing, pins protect the ordering of the lines.
// Never serialise searches, local file names, notes or arbitrary fetch URLs.
export function writingLink(unit:Unit,line=0) {
  return ['#w1',historyPin.directory,earlyPin.sha256,unit.digest,line].join('/')
}

export function writingTarget(hash:string) {
  const [version,history,early,digest,line,...extra]=hash.split('/')
  if(version!=='#w1'||history!==historyPin.directory||early!==earlyPin.sha256||
    !digest||!/^[a-f0-9]{64}$/.test(digest)||!line||!/^(0|[1-9]\d{0,6})$/.test(line)||extra.length) return
  return {id:'writing/'+digest,line:Number(line)}
}

export function findWriting(data:Archive,id:string) {
  const matches=data.units.filter(u=>'writing/'+u.digest===id)
  return matches.length===1?matches[0]:undefined
}

// Resolve each continuous range separately. A gap in a lection must stay a gap.
export function serviceMatches(data:Packet,selection:Place,resolve:(hash:string)=>Place|null) {
  return data.calendar.flatMap((use,calendar)=>use.services.flatMap((s,selected)=>{
    const labels=s.passages.flatMap(p=>p.links.flatMap(l=>{
      const part=resolve(l.hash)
      if(!part || part.edition!==selection.edition || part.book!==selection.book ||
        part.chapter!==selection.chapter)return []
      if(selection.verse!==null && part.verse!==null &&
        ((part.end??part.verse)<selection.verse || (selection.end??selection.verse)<part.verse))return []
      return [l.label]
    }))
    if(!labels.length)return []
    const label=[use.rite,use.jurisdiction,s.date,s.feast,s.name,...new Set(labels)].join(' · ')
    return [{calendar,selected,label}]
  }))
}

export function journeyLink(key:string,hash:string,rings:boolean,writing?:string) {
  const params=new URLSearchParams(readingLink(key,'',true))
  if(rings)params.set('view','empyrean')
  if(writing)params.set('writing',writing)
  return '?'+params.toString()+hash
}

export type Opening={edition:string,snapshot:string,ids:Set<string>}
export function isOpening(data:Archive,u:Unit,selection:Opening) {
  return data.edition===selection.edition && data.snapshot===selection.snapshot &&
    !u.conflict && !!u.ref && selection.ids.has(u.ref.sid)
}
