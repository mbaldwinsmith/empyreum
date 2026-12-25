import { expect, it } from 'vitest'
import { books, position, sky } from '../src/cosmos'
import { Reader } from '../src/reader'
import { openLibrary } from '../src/library'
import sample from '../../contracts/examples/study.json'

it('opens the same books before and after loading the full index', () => {
  const r = new Reader(openLibrary(JSON.stringify(sample)))
  r.editions.forEach((edition, index) => {
    r.changeEdition(index)
    const names = edition.books.map((b): [string,string] => [b.code,b.name])
    const initial = books(edition.source.id,names,index)
    expect(initial).toEqual(sky(r,0))
    for (const star of initial.stars.values()) {
      r.go(star.place)
      expect(r.book.name).toBe(star.label)
      expect(sky(r,0).selected).toBe(star.id)
    }
  })
})

it('places stars at different depths and retains their coordinates on reorder', () => {
  const catalog: [string,string][] = [['a','First'],['b','Second'],['c','Third']]
  const points = () => new Map([...books('test',catalog,0).stars.keys()].map(id=>[id,position(id)]))
  const initial = points()
  expect(new Set([...initial.values()].map(p=>p[2])).size).toBe(3)
  catalog.reverse()
  expect(points()).toEqual(initial)
})
