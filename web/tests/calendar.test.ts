import {it,expect} from 'vitest'
import {civil,paschal,today} from '../src/calendar'
it('separates fixed dates from the Paschal rule',()=>{
  expect(civil(2026,12,25,'Julian')).toBe('2027-01-07')
  expect(civil(2026,12,25,'Revised Julian')).toBe('2026-12-25')
  expect(civil(2800,3,1,'Revised Julian')).toBe('2800-02-29')
  expect(()=>civil(2100,2,29,'Gregorian')).toThrow()
  expect(civil(2100,2,29,'Julian')).toBe('2100-03-14')
  expect(today(new Date(2026,11,25,0,1))).toBe('2026-12-25')
})
it('checks dates and offsets without assigning readings',()=>{
  for(const [year,g,j] of [[2025,'04-20','04-20'],[2026,'04-05','04-12'],[2027,'03-28','05-02']] as const){
    expect(paschal(year,'Gregorian')).toBe(year+'-'+g)
    expect(paschal(year,'Julian')).toBe(year+'-'+j)
  }
  expect(paschal(2027,'Julian',39)).toBe('2027-06-10')
})

import {distribution} from '../src/wordIndex'
it('counts individual occurrences including repeated tokens in a verse',()=>{
  expect([...distribution([1,2,10000003])]).toEqual([[0,2],[1,1]])
})

import {Shelf} from '../src/storage'
it('deduplicates recent places, bounds the list and clears notes',async()=>{
  const s=new Shelf()
  const route='#v1/edition:sample/snapshot:first/v/segment:'
  for(let i=0;i<32;i++) await s.remember(route+i)
  await s.remember(route+12)
  expect(s.recent).toHaveLength(30)
  expect(new Set(s.recent).size).toBe(30)
  await s.annotate(route+12,'private')
  expect(s.notes.get(route+12)).toBe('private')
  await s.clear()
  expect(s.notes.size+s.recent.length).toBe(0)
})
