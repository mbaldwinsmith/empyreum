import {expect,it} from 'vitest'
import {addresses} from '../src/verse-field'
import {galaxy,family} from '../src/galaxy'
import {verseThreads} from '../src/verse-threads'
import type {Scripture} from '../src/scripture'

const books=['PSA','OBA','GEN','1MA','DAG','JHN','ACT','HEB','JAS','REV','PS2','XYZ'].map((code,b)=>({
  code,name:code,chapters:[1,2].map(c=>({label:String(c),verses:Array.from({length:b?3:12},(_,v)=>({
    kind:v===0?'publisher-note':'text',id:code+c+'.'+v,label:String(v)
  }))}))
}))
const {groups,places}=addresses(books,0)
it('packs every indexed text once per level with area proportional to the number of entries',()=>{
  const layout=galaxy(books,groups,places)
  for(const level of [layout.regions,layout.volumes,layout.chapters]){
    expect(level.flatMap(c=>c.ids).sort((a,b)=>a-b)).toEqual(places.map((_,i)=>i))
  }
  expect(layout.xyz.every(Number.isFinite)).toBe(true)
  expect(places.every((_,i)=>Math.abs(layout.xyz[3*i]!)<1&&Math.abs(layout.xyz[3*i+1]!)<1)).toBe(true)
  expect((layout.volumes[0]!.r/layout.volumes[1]!.r)**2).toBeCloseTo(22/4)
  expect(layout.regions).toHaveLength(11)
  expect(family('BEL')).toBe(family('DAN'))
  expect(family('PS2')).toBe(family('PSA'))
  expect(family('4MA')).toBe(family('1MA'))
  expect(galaxy(books,groups,places).xyz).toEqual(layout.xyz)
})
it('resolves printed references by native address, merging reciprocal links and excluding notes and self-links',async()=>{
  const refs=[{origin:'PSA1.1',targets:['PSA1.1','JHN1.0','JHN1.1']},{origin:'JHN1.1',targets:['PSA1.1']}]
  const scripture={editions:[{books,references:refs}]} as unknown as Scripture
  const resolve=verseThreads(scripture,places,0)
  const {links}=await resolve(0,new AbortController().signal)
  expect(links).toHaveLength(1)
  expect(links[0]).toMatchObject({out:true,into:true,index:groups[5]![0]![0]})
})

import regions from '../src/galaxy-regions.v1.json'

it('defines unique public collection codes, finite anchors and an unassigned fallback',()=>{
  const codes=new Set<string>()
  const names=new Set<string>()
  for(const [name,colour,group,x,y] of regions){
    expect(name).toBeTruthy()
    expect(names.has(String(name))).toBe(false)
    names.add(String(name))
    expect(colour).toMatch(/^#[a-f0-9]{6}$/i)
    expect([x,y].every(Number.isFinite)).toBe(true)
    if(group)for(const code of String(group).split(' ')){
      expect(codes.has(code)).toBe(false)
      codes.add(code)
    }
  }
  expect(regions.at(-1)?.[2]).toBe('')
  expect(family('unknown')).toBe(regions.length-1)
})
