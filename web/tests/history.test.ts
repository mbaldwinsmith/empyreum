import { expect, test } from 'vitest'
import { dateLabel, readHistory } from '../src/history'

test('dates keep ranges distinct from exact and estimated points',()=>{
  const d={start:381,end:381,approx:false,url:'https://example.org',credit:'test'}
  expect(dateLabel(d)).toBe('381 AD')
  expect(dateLabel({...d,approx:true})).toBe('c. 381 AD')
  expect(dateLabel({...d,approx:true,end:386})).toBe('c. 381–386 AD')
})
test('an unauthorised history projection is rejected before parsing',async()=>{
  await expect(readHistory('invalid JSON')).rejects.toThrow('Changed history packet')
})
