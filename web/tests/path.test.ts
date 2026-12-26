import { expect, test } from 'vitest'
import { trace, type Edge, type Request } from '../src/path'

function edge(id:string, from:string, to:string, overrides:Partial<Edge>={}):Edge {
  return {id, from, to, kind:'tag', broad:false, ...overrides}
}
const q:Request = {start:'a', end:'c', kinds:['tag','parallel'], backwards:false,
  edges:[edge('z','a','b'),edge('b','a','b'),edge('a','a','b',{broad:true}),
    edge('loop','b','d'),edge('cycle','d','b'),edge('p','c','b',{kind:'parallel'})]}

test('cycles, deterministic witnesses, symmetric parallels and one-way citations',()=>{
  const r = trace(q)
  expect(r.steps).toEqual([{id:'b',next:'b',reverse:false},{id:'p',next:'c',reverse:true}])
  expect(trace({...q,edges:[...q.edges].reverse()})).toEqual(r)
  expect(trace({...q,start:'c',end:'a'}).status).toBe('missing')
  expect(trace({...q,start:'c',end:'a',backwards:true}).steps).toHaveLength(2)
  expect(trace({...q,edges:[...q.edges,edge('s','a','c',{broad:true})]}).steps).toHaveLength(1)
})

test('no implicit filter changes or hidden intermediary',()=>{
  expect(trace({...q,kinds:['tag']}).status).toBe('missing')
  expect(trace({...q,kinds:['parallel']}).status).toBe('missing')
  expect(trace({...q,start:'c',kinds:[]})).toEqual({status:'found',steps:[]})
  expect(trace({...q,end:'unreachable'}).status).toBe('missing')
  expect(trace(q,1).status).toBe('limit')
  const chain = Array.from({length:7},(_,i)=>edge(String(i),String(i),String(i+1)))
  expect(trace({...q,edges:chain,start:'0',end:'7'}).status).toBe('limit')
  expect(trace({...q,edges:chain,start:'0',end:'6'}).steps).toHaveLength(6)
})
