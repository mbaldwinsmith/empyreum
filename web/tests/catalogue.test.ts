import { expect, it } from 'vitest'
import { readCatalogue } from '../src/catalogue'
import valid from '../../contracts/examples/valid.json'
import invalid from '../../contracts/examples/invalid.json'

it('preserves a split label, order and text', () => {
  expect(readCatalogue(JSON.stringify(valid))).toEqual(valid)
})

it('rejects private data without echoing values', () => {
  expect(() => readCatalogue(JSON.stringify(invalid))).toThrow('Invalid /source. must NOT have additional properties')
})

it('rejects a broken file, unknown version, absent credit, missing ID and duplicates', () => {
  expect(() => readCatalogue('{')).toThrow('readable JSON')
  for (const change of [
    { version: '2' },
    { source: { ...valid.source, id: undefined } },
    { source: { ...valid.source, credit: ' ' } },
    { segments: [...valid.segments, ...valid.segments] },
    { segments: [{ ...valid.segments[0], review: 'draft' }] },
  ]) {
    expect(() => readCatalogue(JSON.stringify({ ...valid, ...change }))).toThrow()
  }
})
