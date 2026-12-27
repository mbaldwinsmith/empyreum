import {expect,it} from 'vitest'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import type {Packet} from '../src/supplement'
import {extend} from '../src/early'
import type {Archive} from '../src/history'
import {findWriting,isOpening,journeyLink,serviceMatches,readingLink,serviceKey,serviceTarget,writingLink,writingTarget} from '../src/journeys'
import {writingTopics} from '../src/writing-sky'

const packet:Packet=JSON.parse(readFileSync(new URL('../../sources/alpha/early.json',import.meta.url),'utf8'))
const archive:Archive=JSON.parse(gunzipSync(readFileSync(new URL('../../sources/alpha/history.json.gz',import.meta.url))).toString())
extend(archive,packet)

it('restores each service and only its published ranges, including split readings',()=>{
  const keys=new Set<string>()
  packet.calendar.forEach((use,calendar)=>use.services.forEach((s,selected)=>{
    const key=serviceKey(packet,calendar,selected)
    keys.add(key)
    expect(serviceTarget(packet,key)).toEqual({calendar,selected})
    for(const p of s.passages)for(const {hash} of p.links){
      const url=new URL(readingLink(key,hash,true),'https://example.org/empyreum/')
      expect(url.pathname).toBe('/empyreum/')
      expect(url.searchParams.has('reception')).toBe(true)
      expect(serviceTarget(packet,url.searchParams.get('fromService')!,url.hash)).toEqual({calendar,selected})
      expect(serviceTarget(packet,key,hash+'/changed')).toBeUndefined()
    }
  }))
  expect(keys.size).toBe(5)
  expect(serviceTarget(packet,'missing')).toBeUndefined()
  expect(serviceTarget(packet,serviceKey(packet,0,0),packet.calendar[1]!.services[1]!.passages[0]!.links[0]!.hash)).toBeUndefined()
})

it('round trips every verified writing and rejects missing or ambiguous identities',()=>{
  for(const unit of archive.units){
    const target=writingTarget(writingLink(unit,unit.paragraphs.length))!
    expect(target.line).toBe(unit.paragraphs.length)
    expect(findWriting(archive,target.id)).toBe(unit)
  }
  const u=archive.units[0]!
  const route=writingLink(u,1)
  for(const invalid of [route+'/',route+'e3',route.slice(0,-1)+'-1',route.replace('#w1/','#w1/a'),route.replace(u.digest,'../file')])
    expect(writingTarget(invalid)).toBeUndefined()
  expect(findWriting({...archive,units:[u,u]},'writing/'+u.digest)).toBeUndefined()
  expect(findWriting(archive,'writing/unknown')).toBeUndefined()
})

it('keeps withheld jumps out of opening address groups',()=>{
  const withheld=archive.units.filter(u=>u.conflict)
  expect(withheld).toHaveLength(8)
  const addresses=new Set(archive.units.flatMap(u=>u.ref?[u.ref.label]:[]))
  const hits=new Set([...addresses].flatMap(a=>writingTopics(archive,a).flatMap(t=>t.refs.map(r=>r.hash))))
  expect(hits.size).toBe(528)
  for(const u of withheld)expect(hits.has('writing/'+u.digest)).toBe(false)
})

it('matches individual reading segments without bridging omitted verses or editions',()=>{
  const use=packet.calendar[0]!
  const s={...use.services[0]!,passages:[{role:'Short Gospel',links:[
    {label:'1–5',hash:'first'},{label:'9–14',hash:'last'}
  ]}]}
  const data={...packet,calendar:[{...use,services:[s]}]}
  const place={edition:0,book:1,chapter:0,verse:6}
  const resolve=(hash:string)=>hash==='first'?{...place,verse:1,end:5}:{...place,verse:9,end:14}
  expect(serviceMatches(data,place,resolve)).toEqual([])
  expect(serviceMatches(data,{...place,verse:9,edition:2},resolve)).toEqual([])
  expect(serviceMatches(data,{...place,verse:5,end:9},resolve)[0]?.label).toContain('1–5 · 9–14')
  expect(serviceMatches(data,{...place,verse:null},resolve)).toHaveLength(1)
  expect(serviceMatches(data,place,()=>null)).toEqual([])
})

it('restores a Nativity reading with rings and a verified opening, excluding unrelated writings',()=>{
  const s=packet.calendar[0]!.services[1]!
  const hash=s.passages.flatMap(p=>p.links).find(l=>l.label==='John 1:1–5')!.hash
  const selection={edition:packet.edition,snapshot:packet.snapshot,ids:new Set([hash.split('/')[4]!])}
  const matches=archive.units.filter(u=>isOpening(archive,u,selection))
  expect(matches).toHaveLength(4)
  const u=matches[0]!
  const key=serviceKey(packet,0,1)
  const url=new URL(journeyLink(key,hash,true,writingLink(u,2)),'https://example.org/empyreum/')
  expect(url.searchParams.get('view')).toBe('empyrean')
  expect(url.hash).toBe(hash)
  expect(serviceTarget(packet,url.searchParams.get('fromService')!,url.hash)).toEqual({calendar:0,selected:1})
  const target=writingTarget(url.searchParams.get('writing')!)!
  expect(findWriting(archive,target.id)).toBe(u)
  expect(target.line).toBe(2)
  expect(isOpening(archive,u,{...selection,snapshot:'other'})).toBe(false)
  expect(isOpening(archive,{...u,conflict:'withheld'},selection)).toBe(false)
  expect(isOpening(archive,u,{...selection,ids:new Set()})).toBe(false)
})
