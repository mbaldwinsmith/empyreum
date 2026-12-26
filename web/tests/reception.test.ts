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
