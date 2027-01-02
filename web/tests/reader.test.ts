import { describe, expect, it } from 'vitest'
import { openLibrary } from '../src/library'
import { Reader } from '../src/reader'
import { Scripture } from '../src/scripture'
import { search } from '../src/search'
import valid from '../../contracts/examples/valid.json'

const chapter = (label: string, base: string) => ({
  label, verses: ['8', '8a', '9'].map((n, i) => ({
    label: n, id: 'segment:' + base + i, kind: i === 2 ? 'publisher-note' : 'text',
    text: i === 2 ? 'See next chapter' : 'The tide turns.'
  }))
})
const edition = (id: string) => ({
  title: id, notice: 'Sample', language: 'en', direction: 'ltr',
  source: { id: 'edition:' + id, snapshot: 'snapshot:' + id, credit: 'Sample' },
  books: [
    { code: 'SEA', name: 'Waves', aliases: ['T.', 'Tide'], chapters: [chapter('2', 'x'), chapter('7', 'y')] },
    { code: 'RV', name: 'River', aliases: ['T.'], chapters: [chapter('1', 'z')] }
  ]
})
function fixture() {
  return { format: 'empyreum.readings.v1', editions: [edition('first'), edition('second')] }
}
const open = () => new Reader(openLibrary(JSON.stringify(fixture())))

describe('private reader', () => {
  it('navigates stored order and crosses book boundaries without guessing missing chapters', () => {
    const r = open()
    expect(r.neighbour(-1)).toBeNull()
    r.go(r.neighbour(1)!)
    expect(r.chapter.label).toBe('7')
    r.go(r.neighbour(1)!)
    expect(r.book.name).toBe('River')
    expect(r.neighbour(1)).toBeNull()
    r.go(r.neighbour(-1)!)
    expect(r.chapter.label).toBe('7')
    expect(() => r.go({ ...r.place, verse: 400 })).toThrow('Unknown')
    expect(r.chapter.label).toBe('7')
  })

  it('retains selection while switching views, filtering and inspecting the source', () => {
    const r = open()
    r.go(r.search('tide 7:8a')[0]!.place)
    const before = r.selected
    r.evidence = 'source'
    expect(r.search('tide turns')).toHaveLength(6)
    expect(r.view).toBe('results')
    expect(r.filter).toBe('tide turns')
    r.clearFilter()
    expect(r.selected).toBe(before)
    expect(r.view).toBe('chapter')
    expect(r.filter).toBe('')
    expect(r.evidence).toBe('source')
    r.changeEdition(1)
    expect(r.evidence).toBeNull()
    expect(r.selected).toBeNull()
    expect(r.chapter.label).toBe('2')
    r.go({ ...r.place, book: 1, verse: 0 })
    r.changeEdition(0)
    expect(r.selected).toBe(before)
    r.go(r.previous!)
    expect(r.edition.title).toBe('second')
    expect(r.book.name).toBe('River')
    expect(r.selected?.label).toBe('8')
  })

  it('returns competing aliases, exact split labels, no inferred verses and no notes in text hits', () => {
    const r = open()
    expect(r.search('T.')).toHaveLength(2)
    expect(r.search('Sea 2 : 8a')[0]?.label).toBe('Waves 2:8a')
    expect(r.search('Waves 2:8')[0]?.label).toBe('Waves 2:8')
    expect(r.search('Waves 3')).toEqual([])
    expect(r.search('next chapter')).toEqual([])
    expect(r.search('Waves 2:9')[0]?.excerpt).toBe('See next chapter')
    expect(r.search('TIDE   turns')).toHaveLength(6)
  })

  it('accepts single-chapter shorthand without reinterpreting chapter selections', () => {
    const r = open()
    expect(r.search('River 8')[0]?.label).toBe('River 1:8')
    expect(r.search('River 8–9')[0]?.label).toBe('River 1:8–9')
    expect(r.search('River 1')[0]?.label).toBe('River 1')
    expect(r.search('Waves 8')).toEqual([])
    expect(r.search('River 8:9')).toEqual([])
    r.book.chapters.pop()
    expect(r.search('Waves 8')).toEqual([])
  })

  it('recognises copy-pasted non-breaking hyphens and preserves mixed-script source text', () => {
    const r = open()
    const mixed = 'בְּרֵאשִׁ֖ית Λόγος cælum'
    r.chapter.verses[0]!.text = mixed
    expect(r.search(mixed.normalize('NFD'))[0]?.excerpt).toBe(mixed)
    expect(r.search('Waves 2:8‑9')[0]?.label).toBe('Waves 2:8–9')
  })

  it('rejects impossible ranges without searching verse text or scheduling phrase downloads', async () => {
    const r = open()
    const scripture = new Scripture([])
    scripture.editions.push(...r.editions)
    for (const text of ['Waves 2:9–8', 'Sea 2:8-999', 'Waves 7:8–2:9']) {
      r.chapter.verses[0]!.text = text
      expect(r.search(text)).toEqual([])
      expect(r.addressDiagnostic(text)).toContain('Check the range')
      const result = await search(scripture,[0,1],text,false,new AbortController().signal)
      expect(result.hits).toEqual([])
      expect(result.missing).toEqual([])
      expect(result.diagnostic).toContain('Check the range')
    }
    expect(r.addressDiagnostic('the tide turns')).toBeUndefined()
    expect(r.addressDiagnostic('Waves 2:8–9')).toBeUndefined()
  })

  it('refuses duplicate keys, private fields, empty chapters and unknown formats', () => {
    const data = fixture()
    const e = data.editions[0]!
    const b = e.books[0]!
    const c = b.chapters[0]!
    for (const invalid of [
      { ...data, editions: [e,e] }, { ...data, format: 'empyreum.readings.v2' },
      { ...data, editions: [{ ...e, books: [b,b] }] },
      { ...data, editions: [{ ...e, review: 'private' }] },
      { ...data, editions: [{ ...e, books: [{ ...b, chapters: [c,c] }] }] },
      ...[[], [...c.verses, c.verses[0]], [c.verses[0], {...c.verses[0],label:'4'}]]
        .map(verses => ({ ...data, editions: [{ ...e, books: [{ ...b, chapters: [{ ...c, verses }] }] }] }))
    ]) expect(() => openLibrary(JSON.stringify(invalid))).toThrow()
  })

  it('retains original catalogue labels, language and direction', () => {
    const data = structuredClone(valid)
    Object.assign(data.segments[0]!, { language: 'he', direction: 'rtl', text: 'שָׁלוֹם' })
    const r = new Reader(openLibrary(JSON.stringify(data)))
    expect(r.chapter.verses[0]).toMatchObject({ language: 'he', direction: 'rtl', text: 'שָׁלוֹם' })
    expect(r.chapter.verses.map(v => v.label)).toEqual(['8a', '8b'])
  })
})
