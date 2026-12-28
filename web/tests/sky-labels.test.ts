import {expect,it} from 'vitest'
import {bookOf,clusters,facets} from '../src/clusters'
import {placeLabel,titleFor} from '../src/sky-labels'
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
