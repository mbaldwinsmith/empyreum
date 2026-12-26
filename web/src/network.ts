import { checked } from './scripture'
import type { Pointer } from './study.d'
import { reference } from './places'
import type { Star, Edge } from './cosmos'
import type { Reader, Place } from './reader'

// The indices below refer only to the source book table. Native order can differ.
export type Row = [line:number,votes:number,mask:number,book:number,ch:number,v:number,
  target:number,startCh:number,start:number,endCh:number,end:number]
export type Network = {
  version:3, spans:Record<string,[Row,Row]>, moves:[number,number,number,number,number,number][][],
  cautions:[string,number,number,number,string][],
  publisher:{snapshot:string,extra:Pointer[],pairs:[string,string,number][]},
  books:[string,string][], snapshots:string[], hashes:string[], pairs:[number,number,number][],
  source:{credit:string,terms:string,snapshot:string,sha256:string},numbering:{credit:string,source:string,terms:string}
}
export type Group = {
  star:Star, out:number, into:number, rows:Row[], source:number, other:number
}
export type Connection = Edge & { group?:Group, notes?:Edge[], caption?:string, published?:{star:Star,refs:Set<number>,out:boolean,into:boolean} }
export type Direction = 'both'|'out'|'in'|'off'
const cache = new Map<string,Row[]>()
export async function shard(net:Network, book:number, signal:AbortSignal) {
  const hash=net.hashes[book]!
  const hit=cache.get(hash)
  if (hit) return hit
  const rows=await checked<Row[]>('./network/'+hash+'.json',hash,signal)
  if (cache.size>=3) cache.delete(cache.keys().next().value!)
  cache.set(hash,rows)
  return rows
}

export function mask(net:Network,snapshot:string) {
  const index=net.snapshots.indexOf(snapshot)
  return index<0?0:1<<index
}

// Map source labels before selection, on both ends. Evidence always retains the source row.
const tables=new WeakMap<Network,Map<string,Map<string,[number,number]>>>()
export function projection(net:Network,snapshot:string) {
  let table=tables.get(net)
  if (!table) tables.set(net,table=new Map())
  let moves=table.get(snapshot)
  if (!moves) {
    moves=new Map()
    for (const [b,h,lo,hi,c,v] of net.moves[net.snapshots.indexOf(snapshot)]??[]) {
      for (let i=lo;i<=hi;i++) moves.set(b+'.'+h+'.'+i,[c,v+i-lo])
    }
    table.set(snapshot,moves)
  }
  function address(b:number,h:number,v:number):[number,number] {
    return moves!.get(b+'.'+h+'.'+v)??[h,v]
  }
  return (row:Row):Row=>{
    const [line,votes,bits,a,c,v,b,d,w,e,u]=row
    return [line,votes,bits,a,...address(a,c,v),b,...address(b,d,w),...address(b,e,u)]
  }
}

export function nativePlace(net:Network,r:Reader,b:number,c:number,v:number|null):Place {
  const book=r.edition.books.findIndex(item=>item.code===net.books[b]![1])
  const chapter=r.edition.books[book]!.chapters.findIndex(item=>item.label===String(c))
  const verses=r.edition.books[book]!.chapters[chapter]!.verses
  const verse=v===null?null:verses.findIndex(item=>item.label===String(v))
  if (verse!==null && verses[verse]?.kind!=='text') throw new Error('Missing address')
  return {edition:r.place.edition,book,chapter,verse}
}

function groups(source:number,direction:Direction) {
  const map=new Map<string,Group>()
  function add(star:Star,other:number,out:boolean,n:number,row?:Row) {
    if (direction==='off'||(out?direction==='in':direction==='out')) return
    let group=map.get(star.id)
    if (!group) {
      group={star,source,other,out:0,into:0,rows:[]}
      map.set(star.id,group)
    }
    // A range can contain its own origin. Keep a single citation in that group.
    if (row && group.rows.at(-1)?.[0]===row[0]) return
    if (out) group.out+=n
    else group.into+=n
    if (row) group.rows.push(row)
  }
  return {add,sorted:()=>Array.from(map.values()).sort((a,b)=>
    b.out+b.into-a.out-a.into || a.star.label.localeCompare(b.star.label,'en',{numeric:true}))}
}

export function bookGroups(net:Network,source:number,stars:Map<string,Star>,edition:string,direction:Direction) {
  const result=groups(source,direction)
  for (const [a,b,n] of net.pairs) {
    if (a!==source && b!==source) continue
    const other=a===source?b:a
    const star=stars.get(edition+'/'+net.books[other]![1])
    if (star) result.add(star,other,a===source && !(a===b && direction==='in'),n)
  }
  return result.sorted()
}

export function bookEvidence(rows:Row[],g:Group) {
  return rows.filter(row=>(g.out && row[3]===g.source && row[6]===g.other) ||
    (g.into && row[6]===g.source && row[3]===g.other))
}

export function neighbours(net:Network,source:number,rows:Row[],r:Reader,level:number,direction:Direction) {
  const result=groups(source,direction)
  const translate=projection(net,r.edition.source.snapshot)
  const enabled=mask(net,r.edition.source.snapshot)
  const ch=Number(r.chapter.label), verse=level===1?null:Number((r.selected??r.chapter.verses[0]!).label)
  const stars=new Map<string,Star>()
  function star(book:number,c:number,v:number|null) {
    const key=[book,c,v].join('.')
    let item=stars.get(key)
    if (!item) {
      const place=nativePlace(net,r,book,c,v)
      const id=r.edition.books[place.book]!.chapters[place.chapter]!.verses[place.verse??0]!.id
      item={id,label:reference(r.editions,place),place}
      stars.set(key,item)
    }
    return item
  }
  for (const row of rows) {
    if (!(row[2]&enabled)) continue
    const [,,,a,c,v,b,d,w,e,u]=translate(row)
    if (a===source && c===ch && (verse===null || verse===v) && direction!=='in') {
      for (let j=d;j<=e;j++) {
        const chapter=star(b,j,null)
        if (verse===null) result.add(chapter,b,true,1,row)
        else {
          const p=chapter.place
          const last=j===e?u:r.edition.books[p.book]!.chapters[p.chapter]!.verses.length
          for (let k=j===d?w:1;k<=last;k++) result.add(star(b,j,k),b,true,1,row)
        }
      }
    }
    if (b===source && ch>=d && ch<=e && (verse===null ||
        ((ch>d || verse>=w) && (ch<e || verse<=u))) && direction!=='out') {
      result.add(star(a,c,verse===null?null:v),a,false,1,row)
    }
  }
  return result.sorted()
}

export function citation(net:Network,row:Row) {
  const [first,last]=net.spans[row[0]]??[row,row]
  const [,,,a,c,v,b,d,w]=first
  const [,,,,,,target,,,e,u]=last
  const start=net.books[a]![0]+'.'+c+'.'+v
  const end=net.books[b]![0]+'.'+d+'.'+w
  return start+' → '+end+(b===target && d===e && w===u?'':'–'+net.books[target]![0]+'.'+e+'.'+u)
}
