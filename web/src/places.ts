import type { Reader, Place } from './reader'
import type { Edition } from './library'
import type { Pointer } from './study.d'

const indices = new WeakMap<Edition, Map<string, Omit<Place, 'edition'>>>()

// Key by revision and opaque ID. Labels and array order can differ between files.
function positions(e: Edition) {
  const cached = indices.get(e)
  if (cached) return cached
  const map = new Map<string, Omit<Place, 'edition'>>()
  e.books.forEach((b, book) => b.chapters.forEach((c, chapter) => {
    c.verses.forEach((v, verse) => map.set(v.id, { book, chapter, verse }))
  }))
  indices.set(e, map)
  return map
}

export function fragment(r: Reader) {
  const { id, snapshot } = r.edition.source
  if (r.place.end !== undefined) {
    return ['#v1', id, snapshot, 'r', r.selected!.id, r.chapter.verses[r.place.end]!.id].join('/')
  }
  const kind = r.selected ? 'v' : 'c'
  return ['#v1', id, snapshot, kind, (r.selected ?? r.chapter.verses[0]!).id].join('/')
}

export function parseRoute(hash: string) {
  const parts = /^#v1\/(edition:[A-Za-z0-9][\w.-]*)\/(snapshot:[A-Za-z0-9][\w.-]*)\/(v|c|r)\/(segment:[A-Za-z0-9][\w.-]*)(?:\/(segment:[A-Za-z0-9][\w.-]*))?$/.exec(hash)
  if (!parts || (parts[3] === 'r') !== !!parts[5]) return null
  return { id: parts[1]!, snapshot: parts[2]!, kind: parts[3]!, segment: parts[4]!, last: parts[5] }
}

export function resolve(editions: Edition[], hash: string): Place | null {
  const route = parseRoute(hash)
  if (!route) return null
  const edition = editions.findIndex(e => e.source.id === route.id && e.source.snapshot === route.snapshot)
  if (edition === -1 || !editions[edition]!.books.length) return null
  const p = positions(editions[edition]!).get(route.segment)
  if (!p || (route.kind === 'c' && p.verse !== 0)) return null
  if (route.last) {
    const end = positions(editions[edition]!).get(route.last)
    if (!end || end.book !== p.book || end.chapter !== p.chapter ||
        end.verse === null || p.verse === null || end.verse <= p.verse) return null
    return { ...p, edition, end: end.verse }
  }
  return { ...p, edition, verse: route.kind === 'c' ? null : p.verse }
}

export function reference(editions: Edition[], place: Place) {
  const b = editions[place.edition]!.books[place.book]!
  const c = b.chapters[place.chapter]!
  return b.name + ' ' + c.label + (place.verse === null ? '' : ':' + c.verses[place.verse]!.label) +
    (place.end === undefined ? '' : '–' + c.verses[place.end]!.label)
}

export function endpoint(r: Reader, id: string, edition = r.place.edition): Place {
  const p = positions(r.editions[edition]!).get(id)
  if (!p) throw new Error('Unknown verse in reference.')
  return { ...p, edition }
}

export function groups(r: Reader) {
  const { verse, end } = r.place
  const lines = verse === null ? r.chapter.verses : r.chapter.verses.slice(verse, (end ?? verse) + 1)
  const relevant = new Set(lines.map(v => v.id))
  const outgoing: Pointer[] = [], incoming: Pointer[] = [], unresolved: Pointer[] = []
  for (const ref of r.edition.references ?? []) {
    if (relevant.has(ref.origin)) {
      if (ref.targets.length) outgoing.push(ref)
      else unresolved.push(ref)
    }
    if (ref.targets.some(t => relevant.has(t))) incoming.push(ref)
  }
  return { outgoing, incoming, unresolved }
}
