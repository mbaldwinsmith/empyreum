import { describe, expect, it } from 'vitest'
import data from '../../contracts/examples/study.json'
import { openLibrary } from '../src/library'
import { endpoint, fragment, groups, parseRoute, reference, resolve } from '../src/places'
import { Reader } from '../src/reader'

const open = () => new Reader(openLibrary(JSON.stringify(data)))

describe('Study files and passage links', () => {
  it('round-trips chapter and verse independently of search and array order', () => {
    const r = open()
    const chapter = fragment(r)
    expect(resolve(r.editions, chapter)).toEqual(r.place)
    r.go(endpoint(r, 'segment:c'))
    r.search('private query')
    expect(fragment(r)).toBe('#v1/edition:shore/snapshot:demo/v/segment:c')
    const other = open().edition
    other.source.id = 'edition:other'
    expect(resolve([other, r.edition], fragment(r))).toEqual({ ...r.place, edition: 1 })
    expect(resolve([other], fragment(r))).toBeNull()
    expect(resolve(r.editions, fragment(r).replace('/v/', '/c/'))).toBeNull()
    expect(resolve(r.editions, chapter.replace('demo', 'updated'))).toBeNull()
    expect(resolve(r.editions, chapter.replace('segment:a', 'segment:z'))).toBeNull()
    expect(parseRoute(chapter + '?query=secret')).toBeNull()
  })

  it('keeps the original evidence for every member of a range including split labels', () => {
    const r = open()
    const [row] = groups(r).outgoing
    expect(row).toEqual(data.references[0])
    r.go(endpoint(r, 'segment:c'))
    expect(reference(r.editions, r.place)).toBe('Waves 2:8a')
    expect(groups(r)).toEqual({ incoming: [row], outgoing: [], unresolved: [data.references[1]] })
    r.go({ ...r.place, verse: null })
    expect(groups(r).incoming).toEqual([row])
    expect(groups(new Reader(openLibrary(JSON.stringify(data.readings)))).incoming).toEqual([])
  })

  it('rejects foreign, duplicate, missing and fabricated destinations and private fields', () => {
    for (const patch of [
      { origin: 'segment:missing' }, { edition: 'edition:other' },
      { targets: ['segment:unknown'] }, { targets: ['segment:c', 'segment:c'] },
      { method: 'printed' }, { targets: [] }, { reviewer: 'private' }
    ]) {
      const raw = JSON.stringify({ ...data, references: [{ ...data.references[0], ...patch }] })
      expect(() => openLibrary(raw)).toThrow()
    }
  })
})
