import { expect,it } from 'vitest'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { extend } from '../src/early'
import pin from '../src/early-pin.json'
import { writingTopics } from '../src/writing-sky'
import type { Archive } from '../src/history'
import { services } from '../src/supplement'

const raw=readFileSync(new URL('../../sources/alpha/early.json',import.meta.url))
const packet=JSON.parse(raw.toString())
it('joins only matching editions and retains distinct and searchable texts',()=>{
  expect(createHash('sha256').update(raw).digest('hex')).toBe(pin.sha256)
  const data:Archive=JSON.parse(gunzipSync(readFileSync(new URL('../../sources/alpha/history.json.gz',import.meta.url))).toString())
  expect(()=>extend(data,{...packet,snapshot:'wrong'})).toThrow()
  extend(data,packet)
  const groups=writingTopics(data,'')
  expect(groups).toHaveLength(30)
  expect(new Set(groups.flatMap(g=>g.refs.map(r=>r.hash))).size).toBe(1045)
  expect(writingTopics(data,'Didache').flatMap(g=>g.refs)).toHaveLength(1)
  expect(data.units.slice(1027).every(u=>u.anf?.length && u.paragraphs.length && !u.ref)).toBe(true)
})
it('separates Nativity services and refuses extrapolation',()=>{
  expect(services(packet.calendar,1,'2026-12-25')).toHaveLength(2)
  expect(services(packet.calendar,0,'2026-12-25')).toHaveLength(1)
  expect(services(packet.calendar,0,'2027-12-25')).toHaveLength(0)
})
