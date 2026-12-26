import { expect, it } from 'vitest'
import { included } from '../src/guide'
import { matching } from '../src/layers'

it('combines witness filters and keeps conflicting filters empty',()=>{
  const card=['fathers','Augustine','Tractate','Latin Fathers','Commentary'] as const
  expect(included([...card],['Augustine','','Latin Fathers'])).toBe(true)
  expect(included([...card],['Augustine','Tractate','Greek Fathers'])).toBe(false)
})

it('keeps searches in their layer and finds both wording and addresses',()=>{
  const item={id:'a',kind:'persons' as const,layer:'figures',label:'Example',
    refs:[{label:'Another 1:1',detail:'Literal wording',credit:'Edition',hash:'#reading'}]}
  for (const q of [' EXAMPLE ','Another 1:1','wording']) expect(matching([item],'figures',q)).toEqual([item])
  expect(matching([item],'phrases','Example')).toEqual([])
  expect(matching([item],'figures','absent')).toEqual([])
})
