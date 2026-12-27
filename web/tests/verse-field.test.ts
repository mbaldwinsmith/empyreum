import {it,expect} from 'vitest'
import {addresses,positions,project,nearest,overview,synthetic} from '../src/verse-field'

it('preserves native indices across notes, empty chapters and edition changes',()=>{
  const note={kind:'publisher-note'},text={kind:'text'}
  const {groups,places}=addresses([
    {chapters:[{verses:[note]},{verses:[note,text,text]}]},
    {chapters:[{verses:[text]}]}
  ],2)
  expect(groups).toEqual([[[],[0,1]],[[2]]])
  expect(places.map(p=>[p.edition,p.book,p.chapter,p.verse])).toEqual([[2,0,1,1],[2,0,1,2],[2,1,0,0]])
  const points=positions(groups,places.length)
  expect(points.length).toBe(9)
  expect(points.every(Number.isFinite)).toBe(true)
})

it('retains and picks the final point in a rotated 100,000-star field',()=>{
  const points=synthetic(100000),xy=new Float32Array(200000)
  project(points,xy,{...overview(),yaw:1,pitch:-.3,anchor:99999,zoom:8},412,388)
  expect(nearest(xy,206,194,12)).toBe(99999)
  expect(nearest(xy,10000,10000,12)).toBe(-1)
})

it('keeps all projected points in the opening field at phone and desktop aspect ratios',()=>{
  const points=synthetic(35000),xy=new Float32Array(70000)
  for(const [w,h] of [[412,388],[810,720],[320,250]] as const) {
    project(points,xy,overview(),w,h)
    expect(xy.every((v,i)=>v>0 && v<(i%2?h:w))).toBe(true)
  }
})
