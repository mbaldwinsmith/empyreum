import Ajv2020 from 'ajv/dist/2020'
import schema from '../../contracts/catalogue.v1.json'
import type { Catalogue } from './catalogue.d'

const validate = new Ajv2020({ ownProperties: true }).compile<Catalogue>(schema)

export function readCatalogue(raw: string): Catalogue {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    throw new Error('Choose a readable JSON file.')
  }
  return validateCatalogue(data)
}

export function validateCatalogue(data: unknown): Catalogue {
  if (!validate(data)) {
    const issue = validate.errors?.[0]
    const location = issue?.instancePath || 'catalogue'
    throw new Error(`Invalid ${location}. ${issue?.message ?? 'Check the file format.'}`)
  }
  if (new Set(data.segments.map(s => s.id)).size !== data.segments.length) {
    throw new Error('Duplicate segment ID.')
  }
  return data
}
