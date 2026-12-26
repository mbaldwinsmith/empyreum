import { books, position, sky, styles, subjects } from './cosmos'
import type { Edge } from './cosmos'
import { Reader, type Place } from './reader'
import type { Listing } from './scripture'

const el = (id:string) => document.getElementById(id)!
const level = el('level') as HTMLSelectElement
const list = el('stars') as HTMLSelectElement
const related = el('related')
const state = el('skyState')

export function key(panel:HTMLElement) {
  const intro = document.createElement('p')
  intro.textContent = 'Each bright star opens a reading. The faint dust is decorative. A ring marks the selection. Choose a line or its numbered reference to see the publisher’s note. Only Scripture is available in this release.'
  panel.append(intro)
  for (const [label,colour,shape] of Object.values(subjects)) {
    const line=document.createElement('div')
    line.textContent=shape+'  '+label
    line.style.color=colour
    panel.append(line)
  }
  for (const [label,style] of Object.entries(styles)) {
    const line=document.createElement('div')
    const sample=document.createElement('span')
    sample.className='lineKey'
    sample.style.borderTopStyle=style
    line.append(sample,label)
    panel.append(line)
  }
}

export function atlas(first:Listing | undefined, sample:Reader, open:(p:Place)=>void, inspect:(r:Reader,edges:Edge[],opener:HTMLElement)=>void) {
  let reader:Reader | undefined = first ? undefined : sample
  let graph = first ? books(first.source.id,first.contents,0) : sky(sample,0)
  let graphics:ReturnType<typeof import('./constellation').renderSky> | undefined
  const canvas=el('space') as HTMLCanvasElement
  el('atlas').hidden=false

  function evidence(edges:Edge[],opener:HTMLElement) {
    if (!reader) return
    inspect(new Reader(reader.editions,graph.stars.get(graph.selected)!.place),edges,opener)
  }
  function choose(id:string, centre=false) {
    graph.selected=id
    list.value=id
    related.replaceChildren()
    for (const edge of graph.edges) {
      if (edge.from!==id && edge.to!==id) continue
      const outgoing=edge.from===id
      const other=graph.stars.get(outgoing?edge.to:edge.from)!
      const link=document.createElement('button')
      link.textContent=(related.childElementCount+1)+' · '+(outgoing?'Refers to ':'Referenced by ')+other.label
      link.onclick=()=>evidence([edge],link)
      related.append(link)
    }
    related.hidden=!related.childElementCount
    graphics?.select(id,centre)
  }
  function refresh(s=level.selectedIndex) {
    level.replaceChildren(new Option('All books'))
    if (reader) {
      level.add(new Option(reader.book.name+' · chapters'))
      level.add(new Option(reader.book.name+' '+reader.chapter.label+' · verses'))
      level.selectedIndex=Math.max(0,s)
      graph=sky(reader,level.selectedIndex)
    }
    const units=['book','chapter','star'][level.selectedIndex]!
    const count=graph.stars.size
    el('skyEdition').textContent=(reader?.edition.title??first!.title)+' · '+count+' '+units+(count===1?'':'s')
    list.replaceChildren(...Array.from(graph.stars.values(),star=>new Option(star.label,star.id)))
    graphics?.update(graph,position)
    choose(graph.selected)
  }
  function read(id:string) {
    choose(id)
    const place=graph.stars.get(id)!.place
    // Reopening the start of a selected range should retain the whole range.
    const current=reader?.place
    open(current?.end!==undefined && current.book===place.book &&
      current.chapter===place.chapter && current.verse===place.verse ? current : place)
  }
  list.onchange=()=>choose(list.value,true)
  level.onchange=()=>refresh()
  el('readStar').onclick=()=>read(list.value)
  refresh()
  function unavailable() {
    graphics=undefined
    el('camera').hidden=canvas.hidden=true
    el('labels').replaceChildren()
    state.textContent='3D is unavailable. Choose a reading from the list below or open the library.'
    state.className='fallback'
  }
  // No scene, graphics dependency or network request is required by a standalone copy.
  void import('./constellation').then(({renderSky})=>{
    graphics=renderSky(canvas,read,edges=>evidence(edges,canvas),unavailable)
    graphics.update(graph,position)
    graphics.select(graph.selected,false)
    el('camera').hidden=false
    state.textContent='Drag to rotate · Scroll or pinch to zoom · Select a star to read'
  }).catch(unavailable)
  return (next:Reader,verses=false)=>{
    reader=next
    if (verses || next.place.verse!==null) refresh(2)
    else if (next.place.chapter>0 && level.selectedIndex===0) refresh(1)
    else refresh()
  }
}
