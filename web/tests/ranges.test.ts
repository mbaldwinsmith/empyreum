import { describe, expect, it } from 'vitest'
import { openLibrary } from '../src/library'
import { Reader } from '../src/reader'
import { fragment, groups, reference, resolve } from '../src/places'
import data from '../../contracts/examples/study.json'
import titles from '../src/passages.json'

const open = () => new Reader(openLibrary(JSON.stringify(data)))

describe('passage selection', () => {
  it('retains the exact endpoints, members and evidence for split labels', () => {
    const r = open()
    const [result] = r.search('Tide 2 : 8 – 9')
    r.go(result!.place)
    expect(reference(r.editions, r.place)).toBe('Waves 2:8–9')
    expect(groups(r).unresolved).toHaveLength(1)
    expect(groups(r).incoming).toHaveLength(1)
    const hash = fragment(r)
    expect(resolve(r.editions, hash)).toEqual(r.place)
    expect(resolve(r.editions, hash.replace('segment:d', 'segment:a'))).toBeNull()
    expect(resolve(r.editions, hash.replace('/r/', '/v/'))).toBeNull()
    expect(r.search('Waves 2:9-8a')).toEqual([])
    expect(r.search('Waves 2:8-17')).toEqual([])
    expect(r.search('Waves 2:8a-9')[0]!.place.verse).toBe(1)
  })

  it('splits chapter crossings in native order and honours printed bridges', () => {
    const r = open()
    expect(r.search('Waves 1:1-2:8a').map(h => h.label)).toEqual(['Waves 1:1','Waves 2:8–8a'])
    expect(r.search('Waves 1-2').map(h => h.label)).toEqual(['Waves 1','Waves 2'])
    r.chapter.verses[0]!.label = '1-2'
    expect(r.search('Waves 1:1-2')[0]!.place.end).toBeUndefined()
    expect(r.search('Waves 1:1-2')[0]!.place.verse).toBe(0)
  })

  it('resolves titles only within a listed snapshot, returning ambiguous titles', () => {
    const r = open()
    expect(r.search('Benedicite')).toEqual([])
    const [snapshot, names] = Object.entries(titles.editions)[0]!
    r.edition.source.snapshot = snapshot
    r.edition.books = names.filter(n => n.names.includes('Our Father')).map(n => ({
      code: n.book, name: n.book, aliases: [], chapters: [{
        label: n.address.split(':')[0]!, verses: n.address.split(':')[1]!.split('-').map(label =>
          ({ id: n.book + label, label, text:'example', kind:'text' as const }))
      }]
    }))
    expect(r.search('Lord’s Prayer')).toHaveLength(2)
  })
})
