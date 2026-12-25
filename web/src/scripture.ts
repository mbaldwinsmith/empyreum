import type { Book, Chapter, Edition, Line } from './library'
import type { Place } from './reader'
import { parseRoute } from './places'

// The Pages packager injects these pins. Imported user files never supply URLs.
export interface Listing extends Omit<Edition, 'books'> {
  parallels?: [string,string,string,string][][]
  contents: [string, string][]
  count: number
  index: string
  search: string
  bytes: number
  terms: string
}
type ChapterRow = [string, [string, string, number][], string]
type Index = [string, string, string[], ChapterRow[]][]

export function directory(entry: Listing) {
  return './scripture/' + entry.source.snapshot.slice('snapshot:'.length) + '/'
}

async function checked<T>(url: string, hash: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, referrerPolicy: 'no-referrer', redirect: 'error' })
  if (!response.ok) throw new Error('Reading unavailable')
  const bytes = await response.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  if (Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') !== hash) {
    throw new Error('Reading changed')
  }
  signal.throwIfAborted()
  return JSON.parse(new TextDecoder().decode(bytes))
}

function fill(chapter: Chapter, words: string[]) {
  if (chapter.verses.length !== words.length) throw new Error('Incomplete reading')
  chapter.verses.forEach((v, i) => { v.text = words[i]! })
}

export class Scripture {
  readonly editions: Edition[]
  private files = new WeakMap<Chapter, { name: string, hash: string }>()
  private complete = new Set<number>()

  constructor(readonly listings: Listing[]) {
    this.editions = listings.map(item => ({ ...item, books: [] }))
  }

  match(hash: string) {
    const route = parseRoute(hash)
    return this.listings.findIndex(e => e.source.id === route?.id && e.source.snapshot === route.snapshot)
  }

  async index(i: number, signal: AbortSignal) {
    const e = this.editions[i]!
    if (e.books.length) return
    const item = this.listings[i]!
    const index = await checked<Index>(directory(item) + 'index.json', item.index, signal)
    let number = 0
    e.books = index.map(([code, name, aliases, rows]): Book => ({
      code, name, aliases, chapters: rows.map(([label, values, hash]) => {
        const verses: Line[] = values.map(([id, label, note]) => ({
          id: 'segment:' + id, label, kind: note ? 'publisher-note' : 'text', text: ''
        }))
        const chapter = { label, verses }
        this.files.set(chapter, { name: ++number + '.json', hash })
        return chapter
      })
    }))
  }

  async read(p: Place, signal: AbortSignal) {
    await this.index(p.edition, signal)
    const c = this.editions[p.edition]!.books[p.book]!.chapters[p.chapter]!
    if (c.verses[0]!.text) return
    const { name, hash } = this.files.get(c)!
    const url = directory(this.listings[p.edition]!) + name
    fill(c, await checked<string[]>(url, hash, signal))
  }

  async phrases(i: number, signal: AbortSignal) {
    if (this.complete.has(i)) return
    const item = this.listings[i]!
    const rows = await checked<string[][]>(directory(item) + 'search.json', item.search, signal)
    const chapters = this.editions[i]!.books.flatMap(b => b.chapters)
    if (chapters.length !== rows.length) throw new Error('Incomplete search')
    chapters.forEach((c, n) => fill(c, rows[n]!))
    this.complete.add(i)
  }
}
