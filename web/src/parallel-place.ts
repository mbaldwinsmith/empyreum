import type {Reader, Place} from './reader'
import type {Guide} from './guide'
import type {Network} from './network'
import type {Scripture} from './scripture'
import {resolveCell} from './compare'

// Both native editions must have a route to the SAME audited source slot.
// A gap is meaningful, even where the two printed numbers happen to match.
type Run=[book:number,chapter:number,first:number,last:number,nativeChapter:number,nativeFirst:number]
export type Routes=Record<string,Run[]>
export function parallelPlace(r:Reader,s:Scripture,index:number,guide:Guide|null,
                              net:Pick<Network,'books'>|undefined,routes:Routes):Place|null{
  const target=s.editions[index]
  if(!target || r.editions!==s.editions || !target.books.length)return null
  const {verse,end}=r.place
  const lines=r.chapter.verses.slice(verse??0,verse===null?undefined:(end??verse)+1)
  if(!lines.length || lines.some(l=>l.kind!=='text'))return null
  const key=r.edition.source.id.slice(8), other=target.source.id.slice(8)
  const book=net?.books.findIndex(([,code])=>code===r.book.code)??-1
  const fromRuns=routes[r.edition.source.id+'/'+r.edition.source.snapshot]
  const toRuns=routes[target.source.id+'/'+target.source.snapshot]
  if(!fromRuns || !toRuns)return null
  const src=fromRuns.filter(a=>a[0]===book && String(a[4])===r.chapter.label)
  const dst=toRuns.filter(a=>a[0]===book)
  const places:Place[]=[]
  try{
    for(let i=0;i<lines.length;i++){
      const label=lines[i]!.label
      const row=guide?.rows.find(row=>row.cells.some(([k,b,h,vs])=>
        k===key && b===r.book.code && h===r.chapter.label && vs.includes(label)))
      if(row){
        const from=row.cells.find(c=>c[0]===key)!, to=row.cells.find(c=>c[0]===other)
        if(!to || !from[3].every((v,j)=>lines[i+j]?.label===v))return null
        places.push(resolveCell(s,index,to))
        i+=from[3].length-1
        continue
      }
      const v=Number(label)
      if(!Number.isInteger(v)||String(v)!==label)return null
      const a=src?.find(([, ,lo,hi,,first])=>v>=first && v-first<=hi-lo)
      if(!a)return null
      const slot=v-a[5]+a[2]
      const b=dst?.find(([,ch,lo,hi])=>ch===a[1] && slot>=lo && slot<=hi)
      if(!b)return null
      places.push(resolveCell(s,index,[other,r.book.code,String(b[4]),[String(b[5]+slot-b[2])]]))
    }
  }catch{return null}
  const first=places[0]!
  let last=first.verse!-1
  for(const p of places){
    if(p.book!==first.book || p.chapter!==first.chapter || p.verse!==last+1)return null
    last=p.end??p.verse
  }
  if(verse===null && first.verse===0 && last+1===target.books[first.book]!.chapters[first.chapter]!.verses.length)
    return {...first,verse:null,end:undefined}
  return {...first,end:last===first.verse?undefined:last}
}
