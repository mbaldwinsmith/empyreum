import { layers } from './layers'
import type { Guide } from './guide'
import { attachPublisher, publisherEdges } from './publisher'
import { books, position, sky, styles, subjects } from './cosmos'
import { bookGroups, mask, neighbours, shard, type Connection, type Direction, type Group, type Network } from './network'
import { credits } from './network-panel'
import { Reader, type Place } from './reader'
import type { Scripture } from './scripture'

const el = (id:string) => document.getElementById(id)!
const level = el('level') as HTMLSelectElement
const list = el('stars') as HTMLSelectElement
const related = el('related')
const state = el('skyState')

const data=document.getElementById('network')?.textContent
const net:Network|undefined=data?JSON.parse(data):undefined
const direction=el('direction') as HTMLSelectElement
const previous=el('prevLinks') as HTMLButtonElement
const next=el('nextLinks') as HTMLButtonElement

export function key(panel:HTMLElement) {
  const intro = document.createElement('p')
  intro.textContent = 'Choose Scripture, Figures, Shared wording, Patristics, Tradition or Liturgy. Select a subject to see its readings. Choose a line to inspect the match or a passage star to read. Figures and worship searches find exact terms in a verse. Check the context for namesakes and local liturgical use. The faint dust is decorative. A ring marks the selection. WEB British notes also connect Deuterocanonical books. Choose a WEB note to open it in that edition.'
  panel.append(intro)
  if (net) {
    const note=document.createElement('p')
    note.textContent='Book links count OpenBible source rows, including uncertain numbering. Chapters and verses show only readable address matches in this edition. A range can connect several stars. Arrows point from source to target. ↔ means both directions. “Within” lists references inside the selection. Use the arrows to browse more connections.'
    panel.append(note)
    credits(panel,net)
  }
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

export function atlas(scripture:Scripture, sample:Reader, open:(p:Place)=>void, inspect:(r:Reader|undefined,edges:Connection[],opener:HTMLElement,p:Place,network?:Network)=>void,
  guide:Guide|null,openHash:(hash:string)=>void,show:(title:string,trigger:HTMLElement)=>HTMLElement) {
  if (net) attachPublisher(net,scripture)
  const first=scripture.listings[0]
  let reader:Reader | undefined = first ? undefined : sample
  let graph = first ? books(first.source.id,first.contents,0) : sky(sample,0)
  let graphics:ReturnType<typeof import('./constellation').renderSky> | undefined
  const canvas=el('space') as HTMLCanvasElement
  el('atlas').hidden=false

  let focus=reader
  let task:AbortController|undefined
  const explore=guide && first?layers(guide,scripture,openHash,show,(data,id)=>{
    task?.abort()
    graphics?.update(data,position)
    graphics?.select(id,false)
  },()=>refresh()):undefined
  function evidence(edges:Connection[],opener:HTMLElement) {
    if (explore?.active()) return explore.details(opener,edges)
    const place=graph.stars.get(graph.selected)!.place
    inspect(reader && new Reader(reader.editions,place),edges,opener,place,net)
  }
  function refresh(s=level.selectedIndex,centre=false) {
    task?.abort()
    const active=new AbortController()
    task=active
    level.replaceChildren(new Option('All books'))
    if (focus) {
      level.add(new Option(focus.book.name+' · chapters'))
      level.add(new Option(focus.book.name+' '+focus.chapter.label+' · verses'))
      level.selectedIndex=Math.max(0,s)
      graph=sky(focus,level.selectedIndex)
    } else {
      const chosen=graph.stars.get(graph.selected)!
      graph=books(first!.source.id,first!.contents,0,chosen.place.book)
      level.add(new Option(chosen.label+' · chapters'))
      level.add(new Option(chosen.label+' · verses'))
    }
    const scale=level.selectedIndex
    const base=graph.stars, id=graph.selected
    const edition=focus?.edition??first!
    const source=edition.source
    const enabled=!!net && (!focus || focus.editions===scripture.editions) && mask(net,source.snapshot)!==0
    const mode:Direction=enabled?direction.value as Direction:'both'
    const code=focus?.book.code??first!.contents[base.get(id)!.place.book]![0]
    const index=net?.books.findIndex(b=>b[1]===code)??-1
    el('networkTools').hidden=!enabled
    const published=net && enabled?publisherEdges(net,scripture,base,id,code,scale,mode,focus):new Map<string,Connection>()
    const bookLinks=el('bookLinks')
    bookLinks.hidden=!enabled || !scale || index>=0 || !net?.publisher.pairs.some(([a,b])=>a===code||b===code)
    bookLinks.onclick=()=>{
      refresh(0)
      list.focus({preventScroll:true})
    }
    const publisher=graph.edges.filter(e=>(e.from===id && mode!=='in') || (e.to===id && mode!=='out'))
    el('retryLinks').hidden=true
    function draw(groups:Group[],notice='') {
      const byStar=new Map(published)
      for (const note of publisher) {
        const other=note.from===id?note.to:note.from
        const edge:Connection=byStar.get(other)??{...note,notes:[]}
        edge.notes!.push(note)
        byStar.set(other,edge)
      }
      for (const group of groups) {
        const other=group.star.id
        const edge:Connection=byStar.get(other)??{from:group.out?id:other,to:group.out?other:id,kind:'citation'}
        edge.group=group
        byStar.set(other,edge)
      }
      const edges=[...byStar.values()].sort((a,b)=>Number(a.from===a.to)-Number(b.from===b.to))
      const size=enabled?8:Math.max(1,edges.length)
      function page(offset:number) {
        const shown=edges.slice(offset,offset+size)
        previous.hidden=next.hidden=edges.length<=size
        previous.disabled=offset===0
        next.disabled=offset+size>=edges.length
        previous.onclick=()=>page(offset-size)
        next.onclick=()=>page(offset+size)
        const count=edges.length
        el('linkCount').textContent=notice || (count ?
          (groups.length?'OpenBible'+(publisher.length||published.size?' + notes':''):published.size?'WEB notes':'Publisher')+' · '+
          (count>size?(offset+1)+'–'+Math.min(count,offset+size)+' / ':'')+count :
          !bookLinks.hidden?'No local notes':mode==='off'?'No notes here':index<0?'Outside OpenBible':'No matching links')
        if (count) bookLinks.hidden=true
        graph.stars=new Map(base)
        graph.edges=shown.filter(e=>e.from!==e.to)
        related.replaceChildren()
        related.scrollTop=0
        for (const edge of shown) {
          const g=edge.group, pub=edge.published
          if (pub) graph.stars.set(pub.star.id,pub.star)
          if (g) graph.stars.set(g.star.id,g.star)
          const other=graph.stars.get(edge.from===id?edge.to:edge.from)!
          const link=document.createElement('button')
          const out=pub?.out || g?.out || edge.notes?.some(n=>n.from===id)
          const into=pub?.into || g?.into || edge.notes?.some(n=>n.to===id)
          const number=other.id===id?'':(related.childElementCount+1)+' '
          const label=other.id===id?'Within':out && into?'Both ways':out?'Refers to':'Referenced by'
          const arrow=other.id===id?'Within':out && into?'↔':out?'→':'←'
          const suffix=(g?' · '+(g.out+g.into).toLocaleString('en-GB'):'')+(edge.notes?' · Note':'')+(pub?' · WEB '+pub.refs.size:'')
          edge.caption=label+' '+other.label+suffix
          link.title=edge.caption
          link.textContent=number+arrow+' '+other.label+suffix
          link.setAttribute('aria-label',link.textContent+' · '+label)
          link.onclick=()=>evidence([edge],link)
          related.append(link)
        }
        related.hidden=!shown.length
        const units=['book','chapter','star'][scale]!
        const total=graph.stars.size
        el('skyEdition').textContent=edition.title+' · '+total+' '+units+(total===1?'':'s')
        list.replaceChildren(...Array.from(graph.stars.values(),star=>new Option(star.label,star.id)))
        list.value=id
        graphics?.update(graph,position,Array.from(base.keys()))
        graphics?.select(id,centre)
        centre=false
      }
      page(0)
    }
    if (!net || !enabled || mode==='off' || index<0) return draw([])
    if (!focus || !scale) return draw(bookGroups(net,index,base,source.id,mode))
    const context=focus
    draw([],'Checking links…')
    void shard(net,index,active.signal).then(rows=>{
      if (!active.signal.aborted) draw(neighbours(net,index,rows,context,scale,mode))
    }).catch(()=>{
      if (active.signal.aborted) return
      draw([],'Links unavailable')
      el('retryLinks').hidden=false
    })
  }
  function read(id:string) {
    if (explore?.active()) return explore.choose(id)
    const place=graph.stars.get(id)!.place
    const current=reader?.place
    open(current?.end!==undefined && current.book===place.book &&
      current.chapter===place.chapter && current.verse===place.verse ? current : place)
  }
  list.onchange=()=>{
    if (explore?.active()) return explore.choose(list.value,true)
    const star=graph.stars.get(list.value)!
    if (reader) focus=new Reader(reader.editions,star.place)
    else graph=books(first!.source.id,first!.contents,0,star.place.book)
    refresh(level.selectedIndex,true)
  }
  direction.onchange=el('retryLinks').onclick=()=>refresh()
  level.onchange=()=>{
    const scale=level.selectedIndex
    if (focus || !scale) return refresh()
    // Drill down from the landing sky without opening the reader or fetching text.
    task?.abort()
    const load=new AbortController()
    task=load
    const chosen=graph.stars.get(graph.selected)!
    el('linkCount').textContent='Loading addresses…'
    void scripture.index(chosen.place.edition,load.signal).then(()=>{
      if (load.signal.aborted) return
      focus=reader=new Reader(scripture.editions,chosen.place)
      refresh(scale)
    }).catch(()=>{
      if (load.signal.aborted) return
      refresh(0)
      el('linkCount').textContent='Addresses unavailable. Try again.'
    })
  }
  el('readStar').onclick=()=>explore?.active()?explore.details(el('readStar')):read(list.value)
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
    if (explore?.active()) explore.redraw()
    else {
      graphics.update(graph,position)
      graphics.select(graph.selected,false)
    }
    el('camera').hidden=false
    state.textContent='Drag to rotate · Scroll or pinch to zoom · Select a star to read'
  }).catch(unavailable)
  function sync(next:Reader,verses=false) {
    focus=reader=next
    const external=next.editions!==scripture.editions
    el('layer').hidden=external || !explore
    if (explore?.active()) {
      if (!external && !verses) return
      explore.leave()
    }
    if (verses || next.place.verse!==null) refresh(2)
    else if (next.place.chapter>0 && level.selectedIndex===0) refresh(1)
    else refresh()
  }
  return Object.assign(sync,{showTopic:explore?.show})
}
