import './style.css'
import { fragment, groups, parseRoute, reference, resolve } from './places'
import { renderReferences } from './references'
import { Shelf } from './storage'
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
  tools()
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

  const linked = new Set(edition.references?.flatMap(ref => [ref.origin, ...ref.targets]))
  const content = document.createDocumentFragment()
  chapter.verses.forEach((v, i) => {
    const line = document.createElement('p')
    line.tabIndex = -1
    const anchor = document.createElement('button')
    anchor.textContent = v.label
    anchor.setAttribute('aria-label', 'Select verse ' + v.label)
    if (linked.has(v.id)) {
      anchor.className = 'linked'
      anchor.setAttribute('aria-label', 'Select verse ' + v.label + ' with references')
    }
    anchor.onclick = () => {
      reader.go({ ...reader.place, verse: i })
      source()
      mark()
      remember()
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
  remember()
  display()
  locate()
}

function resume() {
  el('welcome').hidden = true
  el('workspace').hidden = false
  if (reader.place.verse === null) controls()
  else locate()
}

const shelf = new Shelf()
const dialog = el<HTMLDialogElement>('panel')
const panel = el('panelBody')
let opener: HTMLElement | null = null
let notice: number | undefined

function feedback(message: string) {
  window.clearTimeout(notice)
  el('feedback').textContent = message
  notice = window.setTimeout(() => { el('feedback').textContent = '' }, 5000)
}

function tools() {
  const marked = shelf.marks.has(fragment(reader))
  button('save').textContent = marked ? 'Saved ✓' : 'Save'
  button('save').setAttribute('aria-pressed', String(marked))
  const { outgoing, incoming, unresolved } = groups(reader)
  const count = outgoing.length + incoming.length + unresolved.length
  button('refs').textContent = 'References' + (count ? ' · ' + count : '')
}

function showPanel(id: string, title: string) {
  opener = button(id)
  el('panelTitle').textContent = title
  panel.replaceChildren()
  dialog.showModal()
  dialog.scrollTop = 0
}

function closePanel(restore = true) {
  dialog.close()
  if (restore) opener?.focus({ preventScroll: true })
}

button('dismiss').onclick = () => closePanel()
dialog.oncancel = event => {
  event.preventDefault()
  closePanel()
}

function follow(place: Place) {
  closePanel(false)
  jump(place)
}

button('refs').onclick = () => {
  showPanel('refs', 'References')
  renderReferences(reader, panel, follow)
}

button('save').onclick = async () => {
  const key = fragment(reader)
  const done = shelf.toggle(key)
  tools()
  await done
  feedback((shelf.marks.has(key) ? 'Bookmark saved.' : 'Bookmark removed.') +
    (shelf.persistent ? '' : ' Storage unavailable. Changes last for this session only.'))
}

function option(text: string, action: () => void) {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = action
  return b
}

function bookmarks() {
  panel.replaceChildren()
  const message = document.createElement('p')
  message.textContent = shelf.persistent
    ? 'Bookmarks, text size and your last place stay in this browser. Reopen the same bundle to use them.'
    : 'Browser storage is unavailable. Changes last for this session only.'
  panel.append(message)
  let visible = 0
  for (const key of shelf.marks) {
    const place = resolve(reader.editions, key)
    if (!place) continue
    visible++
    const title = reference(reader.editions, place) + ' · ' + reader.editions[place.edition]!.title
    const row = document.createElement('div')
    row.className = 'row'
    const remove = option('Remove', async () => {
      await shelf.toggle(key)
      tools()
      bookmarks()
      button('dismiss').focus()
    })
    remove.setAttribute('aria-label', 'Remove ' + title)
    row.append(option(title, () => follow(place)), remove)
    panel.append(row)
  }
  if (!visible) panel.append('No bookmarks for this bundle yet.')
  const settings = document.createElement('div')
  settings.className = 'destinations'
  const size = option(shelf.large ? 'Standard text' : 'Larger text', async () => {
    await shelf.resize(!shelf.large)
    document.body.classList.toggle('large', shelf.large)
    size.textContent = shelf.large ? 'Standard text' : 'Larger text'
  })
  settings.append(size, option('Clear local data', async () => {
    if (!confirm('Clear all Empyreum bookmarks, text size and last place in this browser?')) return
    await shelf.clear()
    document.body.classList.remove('large')
    tools()
    bookmarks()
    button('dismiss').focus()
  }))
  panel.append(settings)
}
button('saved').onclick = () => {
  showPanel('saved', 'Bookmarks')
  bookmarks()
}

button('copy').onclick = async () => {
  const url = new URL('https://mbaldwinsmith.github.io/empyreum/')
  url.hash = fragment(reader)
  const hint = reader.edition.source.snapshot === sample.source.snapshot
    ? 'Opens the sample.' : 'The recipient needs the same reading file.'
  try {
    await navigator.clipboard.writeText(url.href)
    feedback('Link copied. ' + hint)
  } catch {
    showPanel('copy', 'Copy passage link')
    const field = document.createElement('input')
    field.readOnly = true
    field.value = url.href
    field.setAttribute('aria-label', 'Passage link')
    panel.append(field, hint)
    field.focus()
    field.select()
  }
}

function address(hash: string, replace = false) {
  if (hash === location.hash) return
  const dest = hash || location.href.split('#')[0]!
  try {
    if (replace) history.replaceState(null, '', dest)
    else history.pushState(null, '', dest)
  } catch {
    feedback('This browser could not update the address. You can still copy a link.')
  }
}

function remember(replace = false) {
  const key = fragment(reader)
  address(key, replace)
  void shelf.remember(key)
}

function welcome() {
  el('workspace').hidden = true
  el('welcome').hidden = false
  button('resume').hidden = !reader
  button('ignore').hidden = !location.hash
  const route = parseRoute(location.hash)
  status.textContent = !location.hash ? '' : route
    ? 'Open the matching file for ' + route.id.slice(8) + ' to follow this link. Other editions or revisions cannot restore it.'
    : 'Unrecognised passage link. You can start without it.'
  window.scrollTo(0, 0)
}

function enter(place: Place | null, replace: boolean) {
  if (place) reader.go(place)
  choices('edition', reader.editions.map(e => e.title), 0)
  display()
  remember(replace)
  resume()
}

function open(raw: string, explicitSample = false) {
  const next = new Reader(openLibrary(raw))
  const pending = explicitSample ? '' : location.hash
  const place = resolve(next.editions, pending || shelf.last)
  reader = next
  if (pending && !place) {
    welcome()
    status.textContent = 'This link does not match the selected file. Choose another file or start without the link.'
    button('resume').hidden = true
    return
  }
  enter(place, !!pending)
}

function restore() {
  if (dialog.open) closePanel(false)
  if (location.hash && reader) {
    const place = resolve(reader.editions, location.hash)
    if (place) return enter(place, true)
  }
  const route = parseRoute(location.hash)
  if (route?.id === sample.source.id && route.snapshot === sample.source.snapshot) {
    return open(JSON.stringify(sample))
  }
  welcome()
}

button('ignore').onclick = () => {
  address('', true)
  if (reader) enter(null, true)
  else welcome()
}
button('sample').onclick = () => open(JSON.stringify(sample), true)
button('resume').onclick = () => enter(null, false)
button('home').onclick = () => {
  reader.clearFilter()
  address('')
  welcome()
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
  remember()
  display()
  if (reader.selected) locate()
}
select('book').onchange = () => {
  reader.go({ ...reader.place, book: select('book').selectedIndex, chapter: 0, verse: null })
  remember()
  display()
}
select('chapter').onchange = () => {
  reader.go({ ...reader.place, chapter: select('chapter').selectedIndex, verse: null })
  remember()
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
async function start() {
  file.disabled = button('sample').disabled = true
  await shelf.init()
  document.body.classList.toggle('large', shelf.large)
  window.addEventListener('hashchange', restore)
  const attached = document.getElementById('local-readings')
  if (attached?.textContent) {
    try { open(attached.textContent) }
    catch { status.textContent = 'The attached readings could not be opened.' }
    attached.remove()
  } else restore()
  file.disabled = button('sample').disabled = false
}

void start()
