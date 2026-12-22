import './style.css'
import sample from './sample.json'
import { openLibrary } from './library'
import { Reader, type Hit, type Place } from './reader'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string) => el<HTMLButtonElement>(id)
const select = (id: string) => el<HTMLSelectElement>(id)
const file = el<HTMLInputElement>('file')
const query = el<HTMLInputElement>('query')
const status = el('status')
const passages = el('passages')
let reader: Reader
let hits: Hit[] = []

function choices(id: string, labels: string[], index: number) {
  const control = select(id)
  control.replaceChildren(...labels.map((label, i) => new Option(label, String(i))))
  control.selectedIndex = index
}

function focus(target: HTMLElement, block: ScrollLogicalPosition = 'start') {
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block })
}

function controls() {
  select('edition').focus({ preventScroll: true })
  window.scrollTo(0, 0)
}

function source() {
  el('credit').hidden = !reader.evidence
  button('source').setAttribute('aria-expanded', String(!!reader.evidence))
}

function mark() {
  const { book, chapter, place, selected } = reader
  select('verse').selectedIndex = (place.verse ?? -1) + 1
  el('position').textContent = book.name + ' ' + chapter.label + (selected ? ':' + selected.label : '')
  button('back').disabled = !reader.previous
  passages.querySelector('[aria-current]')?.removeAttribute('aria-current')
  if (place.verse !== null) passages.children[place.verse]!.setAttribute('aria-current', 'location')
}

function display() {
  const { edition, book, chapter, place } = reader
  el('results').hidden = true
  el('hits').replaceChildren()
  hits = []
  query.value = ''
  el('reading').hidden = false
  select('edition').selectedIndex = place.edition
  choices('book', edition.books.map(b => b.name), place.book)
  choices('chapter', book.chapters.map(c => c.label), place.chapter)
  choices('verse', ['All', ...chapter.verses.map(v => v.label)], 0)
  el('credit').textContent = [edition.source.credit, edition.notice].filter(Boolean).join(' · ')
  source()
  el('byline').textContent = edition.title
  el('heading').textContent = book.name + ' ' + chapter.label
  for (const dir of [-1, 1] as const) {
    const next = reader.neighbour(dir)
    document.querySelectorAll<HTMLButtonElement>(dir < 0 ? '.prev' : '.next').forEach(btn => {
      btn.disabled = !next
      btn.onclick = next ? () => jump(next) : null
    })
  }

  const content = document.createDocumentFragment()
  chapter.verses.forEach((v, i) => {
    const line = document.createElement('p')
    line.tabIndex = -1
    const anchor = document.createElement('button')
    anchor.textContent = v.label
    anchor.setAttribute('aria-label', 'Select verse ' + v.label)
    anchor.onclick = () => {
      reader.go({ ...reader.place, verse: i })
      source()
      mark()
    }
    const text = document.createElement('bdi')
    text.lang = v.language ?? edition.language
    text.dir = v.direction ?? edition.direction
    text.textContent = v.text
    line.append(anchor)
    if (v.kind === 'publisher-note') {
      line.className = 'note'
      line.append('Publisher’s note · ')
    }
    line.append(text)
    content.append(line)
  })
  passages.replaceChildren(content)
  mark()
}

function locate() {
  const index = reader.place.verse
  if (index === null) focus(el('heading'))
  else focus(passages.children[index] as HTMLElement, 'center')
}

function jump(place: Place) {
  reader.go(place)
  display()
  locate()
}

function resume() {
  el('welcome').hidden = true
  el('workspace').hidden = false
  if (reader.place.verse === null) controls()
  else locate()
}

function open(raw: string) {
  const next = new Reader(openLibrary(raw))
  reader = next
  choices('edition', reader.editions.map(e => e.title), 0)
  display()
  status.textContent = ''
  button('resume').hidden = false
  resume()
}

button('sample').onclick = () => open(JSON.stringify(sample))
button('resume').onclick = resume
button('home').onclick = () => {
  reader.clearFilter()
  display()
  el('workspace').hidden = true
  el('welcome').hidden = false
  button('resume').focus()
}
button('position').onclick = button('top').onclick = controls
button('source').onclick = () => {
  reader.evidence = reader.evidence ? null : 'source'
  source()
}
button('back').onclick = () => {
  if (reader.previous) jump(reader.previous)
}
select('edition').onchange = () => {
  reader.changeEdition(select('edition').selectedIndex)
  display()
  if (reader.selected) locate()
}
select('book').onchange = () => {
  reader.go({ ...reader.place, book: select('book').selectedIndex, chapter: 0, verse: null })
  display()
}
select('chapter').onchange = () => {
  reader.go({ ...reader.place, chapter: select('chapter').selectedIndex, verse: null })
  display()
}
select('verse').onchange = () => {
  const index = select('verse').selectedIndex
  jump({ ...reader.place, verse: index ? index - 1 : null })
}

function more() {
  const list = el('hits')
  const offset = list.childElementCount
  for (const hit of hits.slice(offset, offset + 25)) {
    const row = document.createElement('button')
    const label = document.createElement('strong')
    label.textContent = hit.label
    row.append(label, hit.excerpt)
    row.onclick = () => jump(hit.place)
    list.append(row)
  }
  button('more').hidden = hits.length <= list.childElementCount
  if (offset) focus(list.children[offset] as HTMLElement)
}

button('more').onclick = more
function closeSearch() {
  reader.clearFilter()
  display()
  locate()
}
button('clear').onclick = closeSearch
el('find').onsubmit = event => {
  event.preventDefault()
  if (!query.value.trim()) return closeSearch()
  hits = reader.search(query.value)
  el('results').hidden = false
  el('reading').hidden = true
  el('hits').replaceChildren()
  el('count').textContent = hits.length ? hits.length + (hits.length === 1 ? ' result' : ' results') : 'No matches in this edition'
  more()
  focus(el('count'))
}

file.onchange = async () => {
  const chosen = file.files?.[0]
  if (!chosen) return
  file.disabled = button('sample').disabled = button('resume').disabled = true
  status.textContent = 'Opening on this device…'
  try {
    if (chosen.size > 24 * 1024 * 1024) throw new Error('Choose a file up to 24 MiB.')
    open(await chosen.text())
  } catch (err) {
    status.textContent = err instanceof Error ? err.message : 'Unable to open this file.'
  } finally {
    file.value = ''
    file.disabled = button('sample').disabled = button('resume').disabled = false
    if (!el('welcome').hidden) file.focus()
  }
}

// Only the separate personal offline copy supplies this inert JSON element.
const attached = document.getElementById('local-readings')
if (attached?.textContent) {
  try { open(attached.textContent) }
  catch { status.textContent = 'The attached readings could not be opened.' }
  attached.remove()
}
