import { expect, it } from 'vitest'
import { books } from '../src/cosmos'
import { bookOrder, rings, ringPositions, scope } from '../src/empyrean'
import type { Member } from '../src/guide'

it('follows profile order once per native volume and retains the rest on the rim',()=>{
  const {stars}=books('source',[['A','One'],['B','Two'],['C','Three'],['D','Four']],0)
  const row=(sources:string[],included=true):Member=>({
    title:'',code:'',sources,included,aliases:[],appendix:false,disputed:false,note:''
  })
  const {local,extra}=bookOrder(stars,'source',[
    row(['C','A']),row(['D'],false),row([]),row(['B']),row(['A'])
  ])
  expect(local.map(s=>s.id)).toEqual(['source/C','source/A','source/B'])
  expect(extra.map(s=>s.id)).toEqual(['source/D'])
  const {bands}=rings(local,extra,'source/D',[...extra,...local],true)
  expect(bands[1]).toMatchObject({extra:true,ids:['source/D']})
  expect(ringPositions(bands).size).toBe(4)
})

it('starts at the top and places stars clockwise with perspective depth',()=>{
  const {stars,selected}=books('s',[['A','a'],['B','b'],['C','c'],['D','d']],0)
  const points=ringPositions(rings([...stars.values()],[],selected,[]).bands)
  expect(points.get(selected)![1]).toBeGreaterThan(0)
  expect(points.get('s/B')![0]).toBeGreaterThan(0)
  expect(points.get('s/C')![2]).toBeGreaterThan(points.get(selected)![2])
})

it('keeps the entire ordered picker, the selected group and each visible neighbour exactly once',()=>{
  const {stars}=books('s',Array.from({length:180},(_,i)=>[String(i),String(i)]),0)
  const all=[...stars.values()]
  for (let count=1;count<=176;count++) {
    const local=all.slice(0,count)
    const picked=local[count-1]!
    const links=[local[0]!,picked,all[179]!]
    const result=rings(local,[],picked.id,links)
    expect(result.pages.flat()).toEqual(local)
    expect(result.pages[result.page]).toContain(picked)
    const ids=result.bands.flatMap(b=>b.ids)
    expect(ids.length).toBeLessThanOrEqual(72+links.length)
    expect(new Set(ids).size).toEqual(ids.length)
    for (const star of links) expect(ids).toContain(star.id)
  }
})

it('separates external note targets from local verses',()=>{
  const {stars,selected}=books('s',[['A','a'],['B','b']],0)
  const first=stars.get(selected)!
  stars.set('c',{...first,id:'c',place:{...first.place,chapter:1}})
  expect(scope(stars,first.place,2)).toEqual([first])
  expect(scope(stars,first.place,1)).toHaveLength(2)
})
