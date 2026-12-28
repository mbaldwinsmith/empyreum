import {groupLayout,partition,portraitGroups} from '../src/star-groups'
import {expect,it} from 'vitest'
import {bookOf,clusters,facets} from '../src/clusters'
import {crosses,placeLabel,titleFor} from '../src/sky-labels'
import {figureLayout} from '../src/figure-sky'
import type {Connection} from '../src/connections'

it('keeps source order and counts a multi-passage reading once per cluster',()=>{
  const rows=[['John','John','Luke'],['Luke'],['John'],['Acts']]
  const groups=clusters(rows,books=>books.map(b=>['Book',b]))
  expect(groups.map(([key,items])=>[key,[...items]])).toEqual([
    ['Book · John',[rows[0],rows[2]]],['Book · Luke',[rows[0],rows[1]]]
  ])
  expect(bookOf('A witness · 1 John 2:3–4')).toBe('1 John')
  expect(bookOf('John of Damascus')).toBeUndefined()
})

it('groups a patristic reading only by an author also named in its citation',()=>{
  const reading={label:'Witness',hash:'a',credit:'',detail:''}
  const c={kind:'fathers',title:'A12 · Theme · Writer',citation:'Writer · Homily',passages:[]} as unknown as Connection
  expect(facets(reading,c)).toContainEqual(['Author','Writer'])
  expect(facets(reading,{...c,citation:'Other author'})).not.toContainEqual(['Author','Writer'])
})

it('retains meaningful titles as the zoom changes',()=>{
  const title='Wedding · John 2:1–11'
  expect([1,1.7,2,4].map(z=>titleFor(title,z))).toEqual(['Wedding','Wedding · John 2',title,title])
  expect(titleFor('USCCB · Epiphany · 2027',1)).toBe('Epiphany · USCCB')
  expect(titleFor('11  Ark of the Covenant',1)).toBe('Ark of the Covenant')
})

it('tries above the point before shifting a caption towards a control',()=>{
  const below={x:130,y:125,w:104,h:24}
  const p={x:130,y:100}
  const box=placeLabel(p,115,24,320,260,[below],[],true,false)!
  expect(box.x).toBe(p.x)
  expect(box.y).toBeLessThan(p.y)
  expect(placeLabel(p,115,24,320,260,[{x:160,y:130,w:320,h:260}],[],true,false)).toBeUndefined()
})

it('keeps distinct figure endpoints away from the hub for sparse and dense selections',()=>{
  for(const size of [1,4,8,60,124]){
    const ids=Array.from({length:size},(_,i)=>'s'+i)
    const locate=figureLayout('centre',ids,['centre'])
    expect(new Set(ids.map(id=>JSON.stringify(locate(id)))).size).toBe(size)
    expect(ids.every(id=>Math.hypot(...locate(id).slice(0,2))>.5)).toBe(true)
  }
})

it('gives each reading one home while keeping unmatched references',()=>{
  const groups=partition([
    {id:'a',tags:[['Book','Luke'],['Book','John']]},
    {id:'b',tags:[['Book','Luke']]},
    {id:'c',tags:[['Book','John']]},
    {id:'d',tags:[['Book','John']]},
    {id:'e',tags:[]}
  ],'Book')
  expect(groups.map(g=>[g.name,g.ids])).toEqual([
    ['Luke',['a','b']],['John',['c','d']],['Other links',['e']]
  ])
})

it.each(['Author','Theme','Reading'])('places all 124 stars deterministically by %s',axis=>{
  const records=Array.from({length:124},(_,i)=>({id:String(i),tags:[[axis,String(i%4)] as [string,string]]}))
  const groups=partition(records,axis)
  expect(groups).toHaveLength(4)
  const layout=groupLayout('hub',groups,[])
  const points=records.map(r=>layout(r.id))
  expect(new Set(points.map(p=>p.join(','))).size).toBe(124)
  expect(layout('hub')).toEqual([0,0,0])
  expect(points).toEqual(records.map(r=>groupLayout('hub',groups,[])(r.id)))
  expect(points[0]![1]).toBeGreaterThan(.35)
  expect(points[2]![1]).toBeLessThan(-.35)
})

it('keeps fourteen mobile group centres distinct',()=>{
  const groups=Array.from({length:14},(_,i)=>({key:String(i),name:String(i),ids:[String(i)],colour:''}))
  const seats=portraitGroups(groups)
  expect(new Set([...seats.values()].map(([x,y])=>x+','+y)).size).toBe(14)
})

it('leaves the route between a star and its label clear',()=>{
  const p={x:150,y:100}
  const caption={x:150,y:128,w:100,h:24}
  expect(crosses(p,{x:150,y:170},caption)).toBe(true)
  expect(crosses(p,{x:150,y:75},caption)).toBe(false)
  const leader={start:{x:25,y:128},end:{x:280,y:128}}
  const box=placeLabel(p,100,24,320,260,[],[],true,false,false,[leader])!
  expect(box.y).toBeLessThan(p.y)
})
