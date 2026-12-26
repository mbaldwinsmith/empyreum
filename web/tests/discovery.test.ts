import { expect, it } from 'vitest'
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
