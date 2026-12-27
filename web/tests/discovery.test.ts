import {expect,it} from 'vitest'
import {fold} from '../src/discover'
import {validate} from '../src/backup'
import {parseGreek} from '../src/morphology'

it('matches complementary spellings in discovery without changing source labels',()=>{
  expect(fold(' Λόγος ')).toBe(fold('λογοσ'))
  expect(fold('Cæsarea')).toBe('caesarea')
})
it('decodes supplied parses without inventing missing fields',()=>{
  expect(parseGreek('N- ----NSM-')).toBe('nominative · singular · masculine')
  expect(parseGreek('3PAI-S--')).toBe('third person · present · active · indicative · singular')
  expect(parseGreek('----QSM-')).toBe('')
  expect(parseGreek('--------')).toBe('')
})
it('rejects malformed backup addresses and records before merging',()=>{
  const key='#v1/edition:test/snapshot:test/v/segment:test'
  const safe={format:'empyreum-study-1',marks:[key],notes:[[key,'<literal>']],paths:['a'.repeat(64)]}
  expect(validate(JSON.stringify(safe))).toEqual(safe)
  for(const diff of [{format:'other'},{marks:['javascript:void(0)']},{notes:[[key,1]]},{paths:['stale']}])
    expect(()=>validate(JSON.stringify({...safe,...diff}))).toThrow()
})
