import {describe,it,expect} from 'vitest'
import {graph,type Star} from '../src/living-model'
import type {Connection} from '../src/connections'
import type {Parallel} from '../src/concordance'
import type {Archive} from '../src/history'
import pin from '../src/semantic-pin.json'

function item(id:string,ids:string[],see:string[]=[]):Connection{
  const hash=['#v1',pin.edition,pin.snapshot,'r',ids[0],ids.at(-1)].join('/')
  return {id,revision:'1',title:id,group:'Sample',claim:'Study',category:'Typology',
    kind:'theme',citation:'Example',source:'',words:[],see,passages:[[id,hash,ids]]}
}
describe('Living Cosmos',()=>{
  it('keeps editorial links distinct from overlaps, including reverse navigation',()=>{
    const g=graph([item('a',['1','2'],['b']),item('b',['2','3']),item('c',['1'])],[])
    expect(g.nearby(g.stars.get('a')!).map(p=>p.why)).toEqual(['Listed passage','Editorial link','1 shared verse'])
    expect(g.nearby(g.stars.get('b')!).some(p=>p.why==='Links here')).toBe(true)
  })
  it('never infers a match from a label or a foreign edition',()=>{
    const b=item('b',['1'])
    b.passages[0]![1]='#v1/another/snapshot/v/1'
    const g=graph([item('a',['1']),b],[])
    expect(g.nearby(g.stars.get('b')!)).toEqual([])
  })
  it('deduplicates repeated segments, never linking to the same star',()=>{
    const g=graph([item('a',['1','1']),item('b',['1','2'])],[])
    const out=g.nearby(g.stars.get('a')!)
    expect(out.find(p=>p.star.id==='b')?.why).toBe('1 shared verse')
    expect(out.some(p=>p.star.id==='a')).toBe(false)
  })
  it('preserves paragraph identity when a directory recovers',()=>{
    const rows:Parallel[]=[['u',1,'x',['1'],'note'],['v',2,'x',['1'],'other']]
    const build=(ids:string[])=>graph([],rows,{periods:[{name:'Writer'}],units:ids.map(digest=>({digest,period:0,title:'Title'}))} as Archive)
    const partial=build(['v']),full=build(['u','v'])
    const found=[...partial.stars.values()].find(s=>s.layer==='Living Catena')!
    expect(partial.missing).toBe(1)
    expect(full.stars.get(found.id)?.links).toEqual(found.links)
    expect(found.links[0]![0]).toBe('Open paragraph 2')
    expect(found.excerptKey).toBe('v/2/x')
    expect(full.stars.get(found.id)?.excerptKey).toBe(found.excerptKey)
    expect(found.links[0]![1]).toMatch(/\/v\/2$/)
  })
})

describe('Trace a connection',()=>{
  it('finds a shortest path, including reverse links, despite cycles and missing stars',()=>{
    const g=graph([item('a',[],['b','c','missing']),item('b',[],['c']),item('c',[]),item('d',[],['c'])],[])
    const start=g.stars.get('a')!
    const trace=g.routes(start)
    expect(trace(g.stars.get('d')!).map(p=>[p.star.name,p.why])).toEqual([
      ['a','Start'],['c','Editorial link'],['d','Links here']])
    expect(trace(start)).toEqual([{star:start,why:'Start'}])
  })
  it('keeps partial overlaps optional and cites both records via exact ranges',()=>{
    const g=graph([item('a',['1','2']),item('b',['2','3']),item('c',['1','2']),item('d',['4'])],[])
    const [a,b,c,d]=['a','b','c','d'].map(id=>g.stars.get(id)!) as [Star,Star,Star,Star]
    expect(g.routes(a)(b)).toEqual([])
    expect(g.routes(a)(c).map(p=>p.why)).toEqual(['Start','Listed passage','Lists this passage'])
    expect(g.routes(a,true)(b).at(-1)?.why).toBe('1 shared verse')
    expect(g.routes(a,true)(d)).toEqual([])
  })
})
