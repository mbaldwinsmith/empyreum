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
it('places every indexed text once per level and anchors each label to its own verses',()=>{
  const layout=galaxy(books,groups,places)
  for(const level of [layout.regions,layout.volumes,layout.chapters]){
    for(const group of level)expect(group.ids).toContain(group.anchor)
    expect(level.flatMap(c=>c.ids).sort((a,b)=>a-b)).toEqual(places.map((_,i)=>i))
  }
  expect(layout.xyz.every(Number.isFinite)).toBe(true)
  expect(places.every((_,i)=>Math.abs(layout.xyz[3*i]!)<1&&Math.abs(layout.xyz[3*i+1]!)<1)).toBe(true)
  expect(layout.volumes[0]!.ids).toHaveLength(22)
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

it('defines unique public collection codes, an unassigned fallback',()=>{
  const codes=new Set<string>()
  const names=new Set<string>()
  for(const [name,colour,group] of regions){
    expect(name).toBeTruthy()
    expect(names.has(String(name))).toBe(false)
    names.add(String(name))
    expect(colour).toMatch(/^#[a-f0-9]{6}$/i)
    if(group)for(const code of String(group).split(' ')){
      expect(codes.has(code)).toBe(false)
      codes.add(code)
    }
  }
  expect(regions.at(-1)?.[2]).toBe('')
  expect(family('unknown')).toBe(regions.length-1)
})

it('winds both arms from the centre outwards with clear space between them',()=>{
  const sample=['GEN','JHN'].map(code=>({code,name:code,chapters:Array.from({length:70},(_,i)=>({
    label:String(i+1),verses:Array.from({length:50},(_,v)=>({kind:'text',id:code+i+'.'+v,label:String(v+1)}))
  }))}))
  const {groups,places}=addresses(sample,0)
  const {xyz,regions}=galaxy(sample,groups,places)
  // Measure each arm's mean direction in successive annuli after removing
  // the display tilt. Loose bounds allow changes to pitch and star scatter.
  const arms=regions.map(group=>{
    const bands=Array.from({length:8},()=>({x:0,y:0,n:0}))
    for(const id of group.ids){
      const x=xyz[3*id]!,y=xyz[3*id+1]!
      const u=.92*x-.39*y,v=(.39*x+.92*y)/.77
      const a=bands[Math.floor(10*Math.hypot(u,v))-1]
      if(a){a.x+=u;a.y+=v;a.n++}
    }
    return bands.map((a,i)=>{
      expect(a.n).toBeGreaterThan(100)
      expect(Math.hypot(a.x,a.y)/a.n).toBeGreaterThan((i+1)*.06)
      return Math.atan2(a.y,a.x)
    })
  })
  for(const [i,angle] of arms[0]!.entries()){
    expect(Math.cos(angle-arms[1]![i]!)).toBeLessThan(-.9)
    if(i)expect(Math.sin(arms[0]![i-1]!-angle)).toBeGreaterThan(.15)
  }
})
