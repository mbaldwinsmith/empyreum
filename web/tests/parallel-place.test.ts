import {test,expect} from 'vitest'
import {parallelPlace,type Routes} from '../src/parallel-place'
import {Reader} from '../src/reader'
import type {Scripture} from '../src/scripture'
import type {Guide} from '../src/guide'
import {openLibrary} from '../src/library'
import data from '../../contracts/examples/study.json'

function fixture(){
  const editions=openLibrary(JSON.stringify(data))
  const a=editions[0]!
  const b=structuredClone(a)
  b.source={...b.source,id:'edition:new',snapshot:'snapshot:new'}
  const s={editions:[a,b]} as Scripture
  const r=new Reader(s.editions,{edition:0,book:0,chapter:1,verse:0,end:1})
  r.chapter.label='2'
  r.chapter.verses.forEach((v,i)=>v.label=String(i+1))
  b.books[0]!.chapters[1]=structuredClone(r.chapter)
  b.books[0]!.chapters[1]!.label='12'
  const routes:Routes={[a.source.id+'/'+a.source.snapshot]:[[0,3,4,5,2,1]],[b.source.id+'/'+b.source.snapshot]:[[0,3,4,5,12,1]]}
  const net={books:[[r.book.name,r.book.code] as [string,string]]}
  return {r,b,s,routes,go:(g:Guide|null=null)=>parallelPlace(r,s,1,g,net,routes)}
}
test('maps shifted ranges and refuses gaps, stale snapshots and publisher notes',()=>{
  const {r,b,routes,go}=fixture()
  expect(go()).toMatchObject({edition:1,verse:0,end:1})
  b.books[0]!.chapters[1]!.verses[1]!.kind='publisher-note'
  expect(go()).toBeNull()
  r.go({...r.place,end:undefined})
  expect(go()?.verse).toBe(0)
  delete routes[b.source.id+'/'+b.source.snapshot]
  expect(go()).toBeNull()
  expect(r.place.edition).toBe(0)
})
test('a divided group must be selected in full',()=>{
  const {r,b,go}=fixture()
  const guide={rows:[{name:'group',cells:[[r.edition.source.id.slice(8),r.book.code,'2',['1','2']],['new',r.book.code,'12',['1']]]}]} as Guide
  expect(go(guide)?.end).toBeUndefined()
  expect(go(guide)?.verse).toBe(0)
  const pin=b.source.snapshot
  b.source.snapshot='snapshot:stale'
  expect(go(guide)).toBeNull()
  b.source.snapshot=pin
  r.go({...r.place,end:undefined})
  expect(go(guide)).toBeNull()
})
