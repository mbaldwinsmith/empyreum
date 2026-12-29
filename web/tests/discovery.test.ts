import {topics} from '../src/layers'
import type {Guide} from '../src/guide'
import type {Scripture} from '../src/scripture'
import type {Connection} from '../src/connections'
import {describe,expect,it} from 'vitest'
import {fold} from '../src/discover'
import {validate} from '../src/backup'
import {parseGreek,parseHebrew} from '../src/morphology'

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

import { partition } from '../src/phrases'
import { pickLines, type Edge } from '../src/cosmos'

it('checks token boundaries, repeated terms, adjacency, order and punctuation',()=>{
  const search=partition([['Peace, peace be with you','peace with be','peaceable','peace be'],['God is love']])
  expect(search('peace peace',false)).toEqual([[0,0,'Peace, peace be with you']])
  expect(search('peace peace',true)).toEqual([])
  expect(search('peace, peace',true)).toHaveLength(1)
  expect(search('peace be',false)).toHaveLength(2)
  expect(search('peace',false)).toHaveLength(3)
  expect(search('be God',false)).toEqual([])
  expect(partition([['light, day and twilight day']])('light day',true)).toEqual([])
  expect(search('  ',false)).toEqual([])
  expect(search('...',true)).toEqual([])
})
it('identifies coincident citations without activating invisible or distant targets',()=>{
  const nodes=new Map(['a','b','c'].map((id,i)=>[id,{x:i*50,y:0,visible:true}]))
  const lines:Edge[]=['b','c'].map(to=>({from:'a',to,kind:'citation'}))
  expect(pickLines(lines,nodes,25,2,6)).toHaveLength(2)
  nodes.get('b')!.visible=false
  expect(pickLines(lines,nodes,25,2,6)).toEqual([lines[1]])
  expect(pickLines(lines,nodes,110,0,6)).toEqual([])
  expect(pickLines([],nodes,25,0,6)).toEqual([])
})

import {discoveryQuery} from '../src/discover'
it('keeps verse boundaries, numbered books and inclusive reading ranges distinct',()=>{
  const q=discoveryQuery(' JOHN   1:1 ')
  expect(q([],['John 1:14','1 John 1:1','John 11:1'])).toBe(false)
  expect(q([],['John 1:1–17'])).toBe(true)
  expect(q(['John 1:1 in commentary'],['John 1:2'])).toBe(false)
  expect(discoveryQuery('John 1:8')([],['John 1:1–14'])).toBe(true)
  expect(discoveryQuery('John 1:8-10')([],['John 1:9'])).toBe(true)
  expect(discoveryQuery('John 1:8-3')([],['John 1:1–17'])).toBe(false)
})

it('keeps interpretations separate from literal matches and namesakes',()=>{
  const guide={trails:[],layers:{searches:[
    ['first','persons','Alex',[['Alex']]],['second','persons','Alex',[['Alex']]]
  ],hits:{first:[[0,'v','Example 1:2',0]],second:[]}}} as unknown as Guide
  const scripture={listings:[{title:'Demo',source:{id:'e',snapshot:'s',credit:'demo'}}]} as unknown as Scripture
  const link={id:'connection/a',figure:'first',category:'Typology',title:'Image',group:'Examples',
    passages:[['Example 2:3','#route',['id']]],citation:'Example'} as Connection
  const rows=topics(guide,scripture,[link])
  expect(rows[0]!.refs.map(r=>r.hash)).toEqual(['connection/a','#v1/e/s/v/v'])
  expect(rows[0]!.refs[0]!.interpretation).toBe(link)
  expect(rows[1]!.refs).toEqual([])
  expect(topics(guide,scripture,[])[0]!.refs).toHaveLength(1)
})

describe('OSHB source labels',()=>{
  it('distinguishes languages, states and attached parts',()=>{
    expect(parseHebrew('HR/Ncfsa')).toBe('Hebrew · preposition + common noun · feminine · singular · absolute')
    expect(parseHebrew('HC/Ncbsc')).toContain('both genders · singular · construct')
    expect(parseHebrew('HVqp3ms')).toContain('qal perfect · third person')
    expect(parseHebrew('AVqp3ms')).toContain('peal perfect · third person')
    expect(parseHebrew('ANxxxa')).toBe('Aramaic · noun · absolute')
    expect(parseHebrew('AT')).toBe('Aramaic · particle')
  })
  it('rejects unknown components and truncated finite verbs',()=>{
    for(const code of ['HVqp','HQ','HC/X','HR/','ZNcfsa','HNcfzq'])expect(parseHebrew(code)).toBe('')
  })
})
