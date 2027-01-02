import {expect,it} from 'vitest'
import {parseQuery,inPeriod,titleRank,normal} from '../src/query-plan'
import {relevance} from '../src/patristic-query'
it('preserves phrases, consecutive words, verse addresses and exclusions',()=>{
  expect(parseQuery('in:scripture John 1:1',0).text).toBe('John 1:1')
  expect(parseQuery('in:catena Isaiah 6:6 AND Gregory',0).groups).toEqual([['Isaiah 6:6','Gregory']])
  expect(parseQuery('author:Augustine "made flesh" AND word OR light -night',0)).toMatchObject({
    groups:[['made flesh','word'],['light']],author:'Augustine',excluded:['night'],scope:-1})
  expect(parseQuery('the word was made flesh',8).groups).toEqual([['the word was made flesh']])
})
it('accepts single compound lemma IDs and normalises final sigma',()=>{
  expect(parseQuery('lang:he lemma:"1254 a"',0)).toMatchObject({text:'1254 a',mode:'lemma',scope:6})
  expect(normal('λόγος')).toEqual(normal('λόγοσ'))
})
it('rejects unsupported syntax and scope combinations',()=>{
  for(const q of ['in:xyz light','author: baptism','in:text unknown:light','AND God','Christ OR','work:"unfinished','in:words light AND love','after:420 before:300 baptism'])
    expect(()=>parseQuery(q,0)).toThrow()
})
it('only admits date ranges wholly inside the requested window',()=>{
  const p=parseQuery('before:400 after:350 baptism',0)
  expect(inPeriod(p,[])).toBe(false)
  expect(inPeriod(p,[{start:388,end:395}])).toBe(true)
  expect(inPeriod(p,[{start:388,end:400}])).toBe(false)
})
it('prioritises title equality and nearby occurrences',()=>{
  expect(titleRank('light','Light')).toBeGreaterThan(titleRank('light','in the light'))
  expect(relevance(900,[120,150])).toBeGreaterThan(relevance(900,[120,860]))
})

it('keeps a copied Bible range together before parsing exclusions',()=>{
  for(const dash of ['-', '‑', '–', '—', '−', '‒']){
    const plan=parseQuery('in:catena Isaiah 6:1 '+dash+' 7 AND Cyril -Gregory',0)
    expect(plan.groups).toEqual([['Isaiah 6:1–7','Cyril']])
    expect(plan.excluded).toEqual(['Gregory'])
  }
})
