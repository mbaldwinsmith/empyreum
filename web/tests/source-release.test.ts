import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import type { Reception } from '../src/reception'
import { sourceModel } from '../src/source-sky'

it('accounts for every approved citation and section in the sky, including exceptions',()=>{
  const file=new URL('../../sources/alpha/reception.json.gz',import.meta.url)
  const data:Reception=JSON.parse(gunzipSync(readFileSync(file)).toString())
  const sky=sourceModel(data)
  const labels=sky.topics('citations','')
  expect(labels).toHaveLength(349)
  const pairs=new Set<string>(),addresses=new Set<string>(),ids=new Set<number>()
  let missing=0,unconfirmed=0,total=0
  for (const topic of labels) {
    let entries=0
    for (const ref of topic.refs) {
      pairs.add(topic.id+'|'+ref.hash)
      addresses.add(ref.hash)
      for (const [id,a,w] of ref.rows!) {
        if (topic.label!==data.authors[a]) throw Error('Attribution mismatch on '+id)
        if (!ref.group![5].some(row=>row[0]===id)) throw Error('Address mismatch on '+id)
        if (ref.kind==='address') missing++
        if (!data.works[w]) unconfirmed++
        entries++
        ids.add(id)
      }
    }
    expect(entries).toBe(topic.total)
    total+=entries
  }
  expect([pairs.size,addresses.size,ids.size,total]).toEqual([56967,18656,68240,68240])
  expect([missing,unconfirmed]).toEqual([117,642])
  const rooms=sky.topics('documents','')
  expect(rooms).toHaveLength(9)
  expect(new Set(rooms.flatMap(t=>t.refs.map(r=>r.section)))).toEqual(new Set(data.links))
})
