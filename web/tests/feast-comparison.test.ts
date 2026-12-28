import {describe,it,expect} from 'vitest'
import dates from '../src/feast-dates.json'
import {matchesDate,target,verifyStudy} from '../src/feast-comparison'

describe('Feast comparisons',()=>{
  it('pairs each comparison with two official sources, without distributing private selections',()=>{
    expect(dates.groups.length).toBe(10)
    for(const group of dates.groups){
      expect(new Set(group.dates.map(d=>d.rite))).toEqual(new Set(['Roman','Byzantine']))
      for(const d of group.dates){
        expect(d.date.startsWith(dates.year+'-')).toBe(true)
        expect(new URL(d.source).hostname).toBe(d.rite==='Roman'?'www.usccb.org':'www.oca.org')
        expect(d).not.toHaveProperty('selected')
      }
    }
  })
  it('distinguishes the two US province groups',()=>{
    const sources=dates.groups.flatMap(g=>g.dates).filter(d=>d.area)
    expect(sources).toHaveLength(2)
    const first=sources[0]!
    const row={...first,pair:'test',service:'example',selected:[],allowedTimes:{},note:''}
    expect(matchesDate(row,first)).toBe(true)
    expect(matchesDate({...row,area:sources[1]!.area},first)).toBe(false)
    expect(matchesDate(row,sources[1]!)).toBe(false)
  })
  it('routes separate sections without filling a gap',()=>{
    const data={edition:'ed',snapshot:'snap',entries:[]}
    const spans=[['a','b'],['d']].map(ids=>target({ids,reference:'test'},data))
    expect(spans).toEqual(['#v1/ed/snap/r/a/b','#v1/ed/snap/v/d'])
  })
  it('rejects unknown files before rendering',async()=>{
    await expect(verifyStudy(new TextEncoder().encode('{}').buffer,{edition:'ed',snapshot:'snap'})).rejects.toThrow()
  })
})
