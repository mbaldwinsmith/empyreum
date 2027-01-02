import {afterEach,expect,it,vi} from 'vitest'
import {excerpt,parallelKey,showExcerpt} from '../src/excerpts'

afterEach(()=>vi.unstubAllGlobals())

it('distinguishes two Scripture readings of the same paragraph',()=>{
  const a=parallelKey(['unit',7,'Book 1:1',[],''])
  const b=parallelKey(['unit',7,'Book 1:2',[],''])
  expect(a).not.toBe(b)
  const node={textContent:JSON.stringify({[a]:{text:'Witness'}})}
  vi.stubGlobal('document',{getElementById:()=>node})
  expect(excerpt(a)?.text).toBe('Witness')
  expect(excerpt(b)).toBeUndefined()
  expect(excerpt('constructor')).toBeUndefined()
  vi.stubGlobal('document',{getElementById:()=>null})
  expect(excerpt(a)).toBeUndefined()
})

it('leaves the existing card alone without usable evidence',()=>{
  vi.stubGlobal('document',{getElementById:()=>({textContent:'{'})})
  expect(showExcerpt({} as HTMLElement,'card')).toBe(false)
})
