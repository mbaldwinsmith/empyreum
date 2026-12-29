import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import type { Archive } from '../src/history'
import { writingTopics, writingId } from '../src/writing-sky'
import { services, verifyReview } from '../src/supplement'

it('places all approved writings once, and reverses only authorised addresses',()=>{
  const file=new URL('../../sources/alpha/history.json.gz',import.meta.url)
  const data:Archive=JSON.parse(gunzipSync(readFileSync(file)).toString())
  const all=writingTopics(data,'')
  expect(all).toHaveLength(29)
  const edges=all.flatMap(t=>t.refs.map(r=>r.hash))
  expect(edges).toHaveLength(1027)
  expect(new Set(edges).size).toBe(1027)
  expect(new Set(edges)).toEqual(new Set(data.units.map(writingId)))
  const addresses=new Map<string,string[]>()
  for (const u of data.units) if (u.ref) {
    const label=u.ref.label
    addresses.set(label,[...addresses.get(label)??[],writingId(u)])
  }
  expect(addresses.size).toBe(479)
  for (const [label,expected] of addresses)
    expect(writingTopics(data,label).flatMap(t=>t.refs.map(r=>r.hash))).toEqual(expected)
  expect(writingTopics(data,' john  1:1 ')[0]?.refs).toHaveLength(4)
  expect(writingTopics(data,'John 1:111')).toHaveLength(0)
})

it('keeps concurrent services separate and never shifts a calendar date',()=>{
  const service={date:'2026-01-01',feast:'Example',type:'Fixed',url:'https://example.org',name:'Morning',passages:[]}
  const calendar={rite:'Example',jurisdiction:'Sample',basis:'Civil',cycle:'Single year',services:[service,{...service,name:'Evening'}]}
  expect(services([calendar],0,service.date)).toHaveLength(2)
  expect(services([calendar],0,'2025-01-01')).toHaveLength(0)
})

it('rejects changed local files before parsing',async()=>{
  await expect(verifyReview('invalid')).rejects.toThrow('Changed review')
})

it('keeps a disputed writing readable without leaking its address into search or labels',()=>{
  const file=new URL('../../sources/alpha/history.json.gz',import.meta.url)
  const data:Archive=JSON.parse(gunzipSync(readFileSync(file)).toString())
  const unit=data.units.find(u=>u.ref)!
  data.units=[{...unit,conflict:'Disputed',ref:{label:'XYZ 99:77',printed:'XYZ 99:77',sid:'withheld'}}]
  for(const term of ['XYZ 99:77','XYZ 99','XYZ']) expect(writingTopics(data,term)).toEqual([])
  const refs=writingTopics(data,'').flatMap(t=>t.refs)
  expect(refs.map(r=>r.hash)).toEqual([writingId(unit)])
  expect(JSON.stringify(refs)).not.toContain('XYZ')
})

it('accounts for each published reading handle across all four inventories',()=>{
  const load=(name:string)=>JSON.parse(readFileSync(new URL('../../sources/alpha/'+name+'.json',import.meta.url),'utf8'))
  const data:Archive=JSON.parse(gunzipSync(readFileSync(new URL('../../sources/alpha/history.json.gz',import.meta.url))).toString())
  const ids=[
    ...writingTopics(data,'').flatMap(t=>t.refs.map(r=>r.hash)),
    ...load('early').texts.map((t:{links:{digest:string}[]})=>'writing/'+t.links[0]!.digest),
    ...load('voices').units.map((u:{revision:string})=>'writing/'+u.revision),
    'writing/'+JSON.parse(readFileSync(new URL('../src/incarnation.json',import.meta.url),'utf8')).sha256
  ]
  expect(ids).toHaveLength(1897)
  expect(new Set(ids).size).toBe(ids.length)
})
