import './style.css'
import sample from './sample.json'
import { readCatalogue } from './catalogue'
import type { Catalogue } from './catalogue.d'

const demo = document.querySelector<HTMLButtonElement>('#sample')!
const input = document.querySelector<HTMLInputElement>('#file')!
const status = document.querySelector<HTMLElement>('#status')!
const passages = document.querySelector<HTMLElement>('#passages')!

function show(catalogue: Catalogue) {
  const fragment = document.createDocumentFragment()
  const credit = document.createElement('p')
  credit.textContent = catalogue.source.credit
  fragment.append(credit)
  for (const segment of catalogue.segments) {
    const ref = document.createElement('h3')
    ref.textContent = `${segment.book} ${segment.chapter}:${segment.label}`
    const text = document.createElement('blockquote')
    text.lang = segment.language
    text.dir = segment.direction
    text.textContent = segment.text
    fragment.append(ref, text)
  }
  passages.replaceChildren(fragment)
}

demo.addEventListener('click', () => {
  show(readCatalogue(JSON.stringify(sample)))
  status.textContent = ''
  passages.focus()
  passages.scrollIntoView({ block: 'nearest' })
})

input.addEventListener('change', async () => {
  const file = input.files?.[0]
  if (!file) return
  input.disabled = demo.disabled = true
  try {
    if (file.size > 1024 * 1024) throw new Error('Choose a preview file of 1 MiB or less.')
    const catalogue = readCatalogue(await file.text())
    show(catalogue)
    status.textContent = 'Catalogue loaded.'
  } catch (err) {
    status.textContent = err instanceof Error ? err.message : 'Unable to read this catalogue.'
  } finally {
    input.value = ''
    input.disabled = demo.disabled = false
    input.focus()
  }
})
