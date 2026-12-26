import { test, expect } from 'vitest'
import { report } from '../src/correction'
import { matched, type Alignment } from '../src/guide'
import { resolveCell } from '../src/compare'
import type { Scripture } from '../src/scripture'
import { openLibrary } from '../src/library'
import data from '../../contracts/examples/study.json'

test('a checked group requires exact edition, local labels and contiguous text',()=>{
  const editions=openLibrary(JSON.stringify(data))
  const s={editions} as Scripture
  const e=editions[0]!, key=e.source.id.slice(8)
  const b=e.books[0]!, chapter=b.chapters[1]!
  const labels=chapter.verses.slice(0,2).map(v=>v.label)
  const row:Alignment={name:'test',cells:[[key,b.code,chapter.label,labels]]}
  expect(matched([row],key,b.code,chapter.label,labels[1])).toEqual([row])
  expect(matched([row],key,b.code,chapter.label,'missing')).toEqual([])
  expect(resolveCell(s,0,row.cells[0]!)).toMatchObject({verse:0,end:1})
  expect(()=>resolveCell(s,0,['other',b.code,chapter.label,labels])).toThrow()
  expect(()=>resolveCell(s,0,[key,b.code,chapter.label,[labels[0]!,'9']])).toThrow()
  chapter.verses[1]!.kind='publisher-note'
  expect(()=>resolveCell(s,0,row.cells[0]!)).toThrow()
})

test('report only includes the public projection and explicitly typed correction',()=>{
  const source={id:'abc',revision:'42',claim:'Witness',history:['Sensitive'],notes:'Private'}
  const message=report(source,'  Compare folio 2. ')
  expect(message).toContain('Witness')
  expect(message).toContain('Compare folio 2.')
  expect(message).not.toMatch(/Sensitive|Private/)
})
