import {expect,it} from 'vitest'
import {paragraphMatch} from '../src/patristic-query'
it('matches whole words, with case and punctuation normalised but visible in excerpts',()=>{
  expect(paragraphMatch('the word')!('In THE—Word, life')).toEqual(['In ','THE—Word',', life'])
  expect(paragraphMatch('light')!('delight')).toBeUndefined()
  expect(paragraphMatch('faith')!('faithful')).toBeUndefined()
  expect(paragraphMatch('God love')!('God is love')).toBeUndefined()
})
it('handles composed and decomposed text and empty punctuation',()=>{
  expect(paragraphMatch('λόγος')!('λόγος'.normalize('NFD'))?.[1]).toBe('λόγος')
  expect(paragraphMatch('***')).toBeUndefined()
})
