import type { Book, Edition } from './library'
import { reference } from './places'
import titles from './passages.json'

// Indices are confined to this open file. Persistent identity belongs to the source IDs.
export type Place = { edition: number, book: number, chapter: number, verse: number | null, end?: number | undefined }
export type Hit = { place: Place, label: string, excerpt: string }
const start = (edition: number): Place => ({ edition, book: 0, chapter: 0, verse: null })
const normal = (s: string) => s.normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ')
const nameKey = (s: string) => normal(s).replaceAll('.', '')

// Accept copied hyphens within a reference only. Source text keeps its own punctuation.
const addressParts = (query: string) => /^(.+?)\s+(\d[\da-z:–—‐‑‒− -]*)$/u.exec(query)
const hyphens = (value: string) => value.replace(/[‐‑‒−]/g, '-')

type Title = { names: string[], book: string, address: string }
const bySnapshot: Record<string, Title[]> = titles.editions
const titleKey = (s: string) => normal(s).replaceAll('’', "'")

// Resolve in native source order. A printed bridge is one address, even
// when its label looks like a range. Longer spans give one hit per chapter.
function span(b: Book, address: string, edition: number, book: number): Place[] {
  if (!address) return [{ edition, book, chapter: 0, verse: null }]
  let text = hyphens(normal(address)).replace(/\s*([:–—-])\s*/g, '$1')
  // In a single chapter, keep its own label for the whole chapter.
  // A lone later chapter may be an extract. Never guess verse numbers there.
  if (b.chapters.length === 1 && b.chapters[0]!.label === '1' && !text.includes(':') && text !== '1') {
    text = '1:' + text
  }
  const chapterAt = (label: string) => b.chapters.findIndex(c => normal(c.label) === label)
  const verseAt = (ch: number, label: string) =>
    b.chapters[ch]?.verses.findIndex(v => hyphens(normal(v.label)) === label) ?? -1
  const exact = /^(\d+[a-z]?):(.+)$/.exec(text)
  if (exact) {
    const chapter = chapterAt(exact[1]!)
    const verse = verseAt(chapter, exact[2]!)
    if (verse >= 0) return [{ edition, book, chapter, verse }]
  }
  const m = /^(\d+[a-z]?)(?::(\d+[a-z]?))?(?:[-–—](?:(\d+[a-z]?):)?(\d+[a-z]?))?$/.exec(text)
  if (!m || (m[3] && !m[2])) return []
  const first = chapterAt(m[1]!)
  const last = chapterAt(m[3] ?? (!m[2] && m[4] ? m[4] : m[1]!))
  if (first < 0 || last < first) return []
  const result: Place[] = []
  for (let chapter = first; chapter <= last; chapter++) {
    if (!m[2]) {
      result.push({ edition, book, chapter, verse: null })
      continue
    }
    if (!m[4]) return []
    const verse = chapter === first ? verseAt(chapter, m[2]) : 0
    const end = chapter === last ? verseAt(chapter, m[4]) : b.chapters[chapter]!.verses.length - 1
    if (verse < 0 || end < verse) return []
    const p: Place = { edition, book, chapter, verse }
    if (end > verse) p.end = end
    result.push(p)
  }
  return result
}

export class Reader {
  previous: Place | undefined
  evidence: 'source' | null = null
  view: 'chapter' | 'results' = 'chapter'
  filter = ''
  private saved = new Map<number, Place>()

  constructor(readonly editions: Edition[], public place = start(0)) {
    if (!editions.length) throw new Error('No readings found.')
  }

  get edition() { return this.editions[this.place.edition]! }
  get book() { return this.edition.books[this.place.book]! }
  get chapter() { return this.book.chapters[this.place.chapter]! }
  get selected() { return this.place.verse === null ? null : this.chapter.verses[this.place.verse]! }

  go(next: Place) {
    const ch = this.editions[next.edition]?.books[next.book]?.chapters[next.chapter]
    if (!ch || (next.verse !== null && !ch.verses[next.verse]) ||
        (next.end !== undefined && (next.verse === null || next.end <= next.verse || !ch.verses[next.end]))) throw new Error('Unknown reading.')
    const p = this.place
    if (next.edition !== p.edition || next.book !== p.book || next.chapter !== p.chapter || next.verse !== p.verse || next.end !== p.end) {
      this.saved.set(p.edition, p)
      this.previous = p
      this.place = next
    }
    this.evidence = null
    this.clearFilter()
  }

  placeFor(index: number) {
    return index === this.place.edition ? this.place : this.saved.get(index) ?? start(index)
  }

  changeEdition(index: number) {
    if (index !== this.place.edition) this.go(this.placeFor(index))
  }

  neighbour(delta: -1 | 1): Place | null {
    let { edition, book, chapter } = this.place
    chapter += delta
    if (!this.book.chapters[chapter]) {
      book += delta
      const next = this.edition.books[book]
      if (!next) return null
      chapter = delta > 0 ? 0 : next.chapters.length - 1
    }
    return { edition, book, chapter, verse: null }
  }

  clearFilter() {
    this.view = 'chapter'
    this.filter = ''
  }

  get titles() {
    return bySnapshot[this.edition.source.snapshot] ?? []
  }

  addresses(input: string): Hit[] {
    const query = normal(input)
    const parts = addressParts(query)
    const titles = this.titles
      .filter(t => t.names.some(n => titleKey(n) === titleKey(query)))
    const hits: Hit[] = []
    this.edition.books.forEach((b, book) => {
      const names = [b.name, b.code, ...b.aliases].map(nameKey)
      const add = (address: string, title = '') => {
        for (const place of span(b, address, this.place.edition, book)) {
          const c = b.chapters[place.chapter]!
          hits.push({ place, label: title + reference(this.editions, place),
            excerpt: c.verses[place.verse ?? 0]!.text })
        }
      }
      if (names.includes(nameKey(query))) add('')
      else if (parts && names.includes(nameKey(parts[1]!))) add(parts[2]!)
      for (const t of titles) if (t.book === b.code) add(t.address, t.names[0] + ' · ')
    })
    return hits
  }

  addressDiagnostic(input: string): string | undefined {
    const parts = addressParts(normal(input))
    if (!parts || !/^\d+[a-z]?(?: *[:–—-] *\d+[a-z]?)*$/.test(hyphens(parts[2]!))) return
    const name = nameKey(parts[1]!)
    if (!this.edition.books.some(b => [b.name, b.code, ...b.aliases].some(n => nameKey(n) === name))) return
    if (this.addresses(input).length) return
    return /[–—-]/.test(hyphens(parts[2]!))
      ? 'Check the range. Both ends must exist in this edition and the end must follow the start.'
      : 'Check the chapter and verse numbers for this edition.'
  }

  search(input: string): Hit[] {
    this.filter = input.trim()
    if (!this.filter) {
      this.clearFilter()
      return []
    }
    this.view = 'results'
    const hits = this.addresses(input)
    if (hits.length || this.addressDiagnostic(input)) return hits
    const query = normal(input)
    const edition = this.place.edition

    // Literal phrase scan on submit, restricted to the open edition's running text.
    this.edition.books.forEach((b, book) => b.chapters.forEach((c, chapter) => {
      c.verses.forEach((v, verse) => {
        if (v.kind === 'text' && normal(v.text).includes(query)) {
          hits.push({ place: { edition, book, chapter, verse },
            label: b.name + ' ' + c.label + ':' + v.label, excerpt: v.text })
        }
      })
    }))
    return hits
  }
}
