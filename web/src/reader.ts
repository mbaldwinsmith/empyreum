import type { Edition } from './library'

// Indices are confined to this open file. Persistent identity belongs to the source IDs.
export type Place = { edition: number, book: number, chapter: number, verse: number | null }
export type Hit = { place: Place, label: string, excerpt: string }
const start = (edition: number): Place => ({ edition, book: 0, chapter: 0, verse: null })
const normal = (s: string) => s.normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ')
const nameKey = (s: string) => normal(s).replaceAll('.', '')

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
    if (!ch || (next.verse !== null && !ch.verses[next.verse])) throw new Error('Unknown reading.')
    const p = this.place
    if (next.edition !== p.edition || next.book !== p.book || next.chapter !== p.chapter || next.verse !== p.verse) {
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

  addresses(input: string): Hit[] {
    const query = normal(input)
    const parts = /^(.+?)\s+(\d+[a-z]?)(?:\s*:\s*([^\s]+))?$/u.exec(query)
    const hits: Hit[] = []
    const edition = this.place.edition
    // Return all matching book names, including ambiguous abbreviations.
    this.edition.books.forEach((b, book) => {
      const names = [b.name, b.code, ...b.aliases].map(nameKey)
      const whole = names.includes(nameKey(query))
      if (!whole && !(parts && names.includes(nameKey(parts[1]!)))) return
      const chapter = whole ? 0 : b.chapters.findIndex(c => normal(c.label) === parts![2])
      const c = b.chapters[chapter]
      if (!c) return
      const verse = whole || !parts?.[3] ? null : c.verses.findIndex(v => normal(v.label) === parts[3])
      if (verse === -1) return
      const label = b.name + ' ' + c.label + (verse === null ? '' : ':' + c.verses[verse]!.label)
      hits.push({ place: { edition, book, chapter, verse }, label, excerpt: c.verses[verse ?? 0]!.text })
    })
    return hits
  }

  search(input: string): Hit[] {
    this.filter = input.trim()
    if (!this.filter) {
      this.clearFilter()
      return []
    }
    this.view = 'results'
    const hits = this.addresses(input)
    if (hits.length) return hits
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
