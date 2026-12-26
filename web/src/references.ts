import { correction } from './correction'
import type { Reader, Place } from './reader'
import type { Edge } from './cosmos'
import type { Pointer } from './study.d'
import { endpoint, groups, reference } from './places'

export const basis = {
  tag: 'The publisher tagged this reference.',
  list: 'This address continues a list in the printed reference.',
  inherited: 'The book or chapter is inferred from the printed note and its location.',
  printed: 'The printed citation has no confirmed destination in this edition.'
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text: string) {
  const el = document.createElement(tag)
  el.textContent = text
  return el
}

export function renderReferences(r: Reader, panel: HTMLElement, go: (p: Place) => void, published=false, parallels=false, filter?:Edge[]) {
  const { incoming, outgoing, unresolved } = groups(r)
  const label = (id: string) => reference(r.editions, endpoint(r, id))
  const button = (id: string) => {
    const b = element('button', label(id))
    b.onclick = () => go(endpoint(r, id))
    return b
  }
  panel.replaceChildren(element('p', r.edition.title + ' · ' + reference(r.editions, r.place)))
  if (!outgoing.length && !incoming.length && !unresolved.length) {
    if (parallels) return
    panel.append(element('p', 'No publisher references are included here.'))
    if (r.selected) {
      const chapter = element('button', 'Open the whole chapter')
      chapter.onclick = () => go({ ...r.place, verse: null, end: undefined })
      panel.append(chapter)
    }
    if (published) return
    for (const [index, edition] of r.editions.entries()) {
      const first = edition.references?.find(ref => ref.targets.length)
      if (!first) continue
      const place = endpoint(r, first.origin, index)
      const browse = element('button', 'Try ' + reference(r.editions, place) + ' · ' + edition.title)
      browse.onclick = () => go(place)
      panel.append(browse)
    }
    return
  }
  panel.append(element('p', published ? 'These links follow the publisher’s notes and printed references. A tag does not establish a quotation.' : 'These are publisher notes awaiting review. A reference alone does not establish a quotation.'))
  function group(title: string, rows: Pointer[], reverse = false) {
    if (filter) rows=rows.filter(r=>filter.some(e=>e.from===r.origin && r.targets.includes(e.to)))
    if (!rows.length) return
    panel.append(element('h3', title))
    for (const ref of rows) {
      const last = ref.targets.at(-1)
      const where = last ? label(ref.targets[0]!) + (ref.targets.length > 1 ? ' – ' + label(last) : '') : ref.printed
      const origin = label(ref.origin)
      const item = document.createElement('details')
      item.open=!!filter
      item.append(element('summary', reverse ? where + ' is referred to by the note at ' + origin
        : 'Note at ' + origin + ' refers to ' + where))
      if (!published) item.append(element('blockquote', ref.note))
      item.append(element('p', ref.method==='printed' && ref.targets.length?'The note prints this address without a structured tag.':basis[ref.method]),
        element('p', 'Printed reference · ' + ref.printed),
        element('p', r.edition.source.credit + ' · Note at ' + origin))
      if (ref.difference) {
        const { usfm, usfx } = ref.difference
        item.append(element('p', 'Note numbering differs between sources. USFM ' +
          (usfm || '(unlabelled)') + ' · USFX ' + (usfx || '(unlabelled)') + '. Check the original.'))
      }
      if (r.edition.source.credit.endsWith('via eBible.org')) {
        const link = element('a', 'Open edition at eBible.org ↗')
        link.href = 'https://ebible.org/' + encodeURIComponent(ref.edition.slice('edition:'.length)) + '/'
        link.target = '_blank'
        link.rel = 'noreferrer noopener'
        item.append(link)
      }
      const options = document.createElement('div')
      options.className = 'destinations'
      for (const id of reverse ? [ref.origin] : ref.targets) options.append(button(id))
      item.append(options)
      if (published) item.append(correction({id:ref.origin+'/'+r.edition.references!.indexOf(ref),
        revision:r.edition.source.snapshot,claim:origin+' · '+ref.printed}))
      panel.append(item)
    }
  }
  group('From this reading', outgoing)
  group('To this reading', incoming, true)
  group('Printed citations only', unresolved)
}
