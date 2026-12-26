import { sourceFan, sourceModel } from '../src/source-sky'
import { expect, it } from 'vitest'
import { catalogue, type Reception } from '../src/reception'

const data:Reception={
  version:1,edition:'sample',editionName:'Example',snapshot:'v1',register:'demo',
  index:{source:'',changes:'',credit:'',license:''},links:[],
  authors:['A','A (via compilation)'],works:['Homily',''],
  groups:[['Example','EXA',1,1,'x',[[2,1,0],[1,0,0],[5,0,0]]],
    ['Example','EXA',1,10,'y',[[3,0,1]]],['1 Example','1EX',1,1,'',[[4,1,1]]]]
}
const {total,search}=catalogue(data)
const ids=(text:string,author='')=>search({text,author}).map(x=>x.entry[0])
it('selects the full numeric address and preserves repeated source labels',()=>{
  expect(total).toBe(5)
  expect(ids('Example 1:1')).toEqual([1,2,5])
  expect(ids(' EXA  1:10')).toEqual([3])
  expect(ids('Example 1')).toEqual([1,2,3,5])
  expect(ids('1 Example 1:1')).toEqual([4])
  expect(ids('#4')).toEqual([4])
})
it('combines source, work and verse filters without silently broadening',()=>{
  expect(ids('Homily','A')).toEqual([1,5])
  expect(ids('compilation')).toEqual([2,4])
  expect(ids('EXA 1:10','A (via compilation)')).toEqual([])
  expect(search({text:'',author:'',limit:new Set(['segment:x'])})).toHaveLength(3)
  expect(search({text:'',author:'',limit:new Set()})).toEqual([])
})


it('groups only identical attribution and address pairs, retaining every record',()=>{
  const sky=sourceModel(data)
  const matches=sky.topics('citations','Example 1')
  expect(matches.map(t=>t.label)).toEqual(data.authors)
  expect(matches.map(t=>t.refs.length)).toEqual([2,1])
  expect(matches[0]!.refs[0]!.rows?.map(row=>row[0])).toEqual([1,5])
  expect(matches[0]!.refs[0]!.hash).toBe(matches[1]!.refs[0]!.hash)
  const hub=sky.topics('citations','Example 1:1')[0]!
  expect(hub.id).toBe(matches[0]!.refs[0]!.hash)
  expect(hub.refs.map(r=>r.hash)).toEqual(matches.map(t=>t.id))
  expect(hub.refs.map(r=>r.rows?.length)).toEqual([2,1])
  expect(sky.topics('citations','#5')[0]!.refs[0]!.rows).toEqual([[5,0,0]])
  expect(sky.topics('citations','missing')).toEqual([])
})

it('keeps unavailable addresses visible without creating a Scripture route',()=>{
  const sky=sourceModel(data)
  const ref=sky.topics('citations','#4')[0]!.refs[0]!
  expect(ref.hash).not.toMatch(/^#/)
  expect(ref.label).toContain('Index only')
  expect(ref.rows).toEqual([[4,1,1]])
})

it('keeps reading room sections separate even where titles or URLs coincide',()=>{
  const sky=sourceModel({...data,links:[
    ['Councils','Volume 1','Example · Creed','https://example.org/a'],
    ['Creeds','Volume 1','Example · Creed','https://example.org/a'],
    ['Councils','Volume 1','Example · Canons','https://example.org/b']
  ]})
  const all=sky.topics('documents','')
  expect(all.map(t=>t.refs.length)).toEqual([2,1])
  expect(new Set(all.flatMap(t=>t.refs.map(ref=>ref.hash))).size).toBe(3)
  expect(sky.topics('documents','canons')[0]!.refs).toHaveLength(1)
  expect(sky.topics('documents','missing')).toEqual([])
})

it('keeps adjacent stars separate when looking at one address',()=>{
  const names=Array.from({length:8},(_,i)=>'entry-'+i)
  const locate=sourceFan('anchor',names)
  expect(locate('anchor')).toEqual([0,0,0])
  expect(new Set(names.map(n=>locate(n).slice(0,2).join(','))).size).toBe(8)
  expect(new Set(names.map(n=>locate(n)[2])).size).toBeGreaterThan(1)
})
