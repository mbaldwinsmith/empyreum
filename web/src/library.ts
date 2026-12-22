import Ajv2020 from 'ajv/dist/2020'
import schema from '../../contracts/bundle.v1.json'
import type { Bundle, Verse, Source } from './bundle.d'
import { validateCatalogue } from './catalogue'

export type Line = Verse & { language?: string, direction?: 'ltr' | 'rtl' }
export interface Chapter { label: string, verses: Line[] }
export interface Book { code: string, name: string, aliases: string[], chapters: Chapter[] }
export interface Edition {
  source: Source
  title: string
  notice: string
  language: string
  direction: 'ltr' | 'rtl'
  books: Book[]
}

const validate = new Ajv2020({ ownProperties: true }).compile<Bundle>(schema)

function unique(keys: string[], field: string) {
  if (new Set(keys).size !== keys.length) throw new Error('Duplicate ' + field + '.')
}

function legacy(data: unknown): Edition {
  const { source, segments } = validateCatalogue(data)
  const books: Book[] = []
  for (const s of segments) {
    let book = books.at(-1)
    if (!book || book.code !== s.book) {
      book = { code: s.book, name: s.book, aliases: [], chapters: [] }
      books.push(book)
    }
    let chapter = book.chapters.at(-1)
    if (!chapter || chapter.label !== s.chapter) {
      chapter = { label: s.chapter, verses: [] }
      book.chapters.push(chapter)
    }
    chapter.verses.push({ ...s, kind: 'text' })
  }
  return { source, title: source.credit, notice: '', language: segments[0].language,
    direction: segments[0].direction, books }
}

export function openLibrary(raw: string): Edition[] {
  let data: unknown
  try { data = JSON.parse(raw) }
  catch { throw new Error('Choose a readable JSON file.') }
  let editions: Edition[]
  if (data && typeof data === 'object' && Object.hasOwn(data, 'format')) {
    if (!validate(data)) throw new Error('Invalid reading bundle. Check its version and contents.')
    editions = data.editions
  } else {
    editions = [legacy(data)]
  }
  unique(editions.map(e => e.source.id), 'edition')
  for (const e of editions) {
    unique(e.books.map(b => b.code), 'book code')
    unique(e.books.map(b => b.name), 'book name')
    const ids = new Set<string>()
    for (const b of e.books) {
      unique(b.chapters.map(c => c.label), 'chapter')
      for (const c of b.chapters) {
        unique(c.verses.map(v => v.label), 'verse')
        for (const v of c.verses) {
          if (ids.has(v.id)) throw new Error('Duplicate segment ID.')
          ids.add(v.id)
        }
      }
    }
  }
  return editions
}
