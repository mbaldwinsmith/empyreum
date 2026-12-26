import { describe, expect, it } from 'vitest'
import { position, sky, styles, subjects } from '../src/cosmos'
import { term, unpack } from '../src/wordIndex'
import { Reader } from '../src/reader'
import { openLibrary } from '../src/library'
import sample from '../../contracts/examples/study.json'

describe('source word search',()=>{
  it('keeps exact forms, relaxed spelling and lemma keys apart',()=>{
    expect(term('exact','ε\u0301')).toEqual(term('exact','έ'))
    expect(term('lemma','λόγος')).not.toEqual(term('exact','λόγος'))
    expect(term('relaxed','ΛΌΓΟΣ')).toEqual(term('relaxed','λογος'))
    expect(term('relaxed','בְּרֵאשִׁ֖ית').lookup).toBe('relaxed:בראשית')
    expect(term('classical','jVæ').lookup).toBe('classical:iuae')
    expect(unpack(20004002)).toEqual([2,4,2])
  })
})
describe('cosmos foundations',()=>{
  it('retains positions across inventories and exposes links and isolated verses',()=>{
    const r=new Reader(openLibrary(JSON.stringify(sample)))
    const before=sky(r,0)
    const star=before.stars.get(before.selected)!
    const book=structuredClone(r.book)
    book.code='NoDaniel'
    r.edition.books.push(book)
    const after=sky(r,0)
    expect(after.stars.size).toBe(before.stars.size+1)
    expect(position(after.selected)).toEqual(position(star.id))
    r.edition.books.pop()
    r.go({edition:0,book:0,chapter:1,verse:null})
    const chapter=sky(r,2)
    expect(chapter.edges.length).toBeGreaterThan(0)
    expect(r.chapter.verses.every(v=>chapter.stars.has(v.id))).toBe(true)
  })
  it('distinguishes every subject without colour',()=>{
    expect(Object.keys(subjects).sort()).toEqual([
      'address','attribution','collection','council','creation','creed','fathers',
      'persons','revelation','scripture','theme','worship'
    ])
    const symbols=Object.values(subjects).map(s=>s[2])
    expect(new Set(symbols).size).toBe(symbols.length)
    expect(new Set(Object.values(styles)).size).toBe(3)
  })
})
