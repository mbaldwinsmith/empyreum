import {reference} from './places'
import {arrangement,groupLayout,type Island} from './star-groups'
import {clusterPicker} from './clusters'
import {densityControl} from './density'
import {excerpt} from './sky-preview'
import {people} from './figures'
import type { MapSource } from './reception'
import { layers, type SourceAccess } from './layers'
import { external, tag, type Guide } from './guide'
import { bookOrder, rings, scope, type Orbit } from './empyrean'
import { attachPublisher, publisherEdges } from './publisher'
import { books, position, sky, starTaps, styles, subjects } from './cosmos'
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
export const net:Network|undefined=data?JSON.parse(data):undefined
const direction=el('direction') as HTMLSelectElement
export function key(panel:HTMLElement) {
  panel.append(densityControl(),tag('p','The large ring marks your selection. Each coloured group gathers related stars. Choose its name to zoom in, then use Back to return. Group by changes the arrangement while keeping every reference. A reading shared by several groups is placed once, using its first matching value. Numbered arrows fly to destinations outside the view. Point to a reference or focus it to trace its thread. Use All clusters to narrow the map to readings sharing a book, theme, author or other recorded detail. Grouping implies no new interpretation.'))
  const intro = document.createElement('p')
  intro.textContent = 'Choose Scripture, Figures, Shared wording, Patristics, Tradition or Liturgy. Select a subject to see its readings. Choose a line to inspect the match or a passage star to read. Figures and worship searches find exact terms in a verse. Check the context for namesakes and local liturgical use. The faint dust is decorative. A ring marks the selection. WEB British notes also connect Deuterocanonical books. Choose a WEB note to open it in that edition.'
  panel.append(tag('h3','Moving around the sky'),tag('p','Click or tap a star to read without moving the map. Return and choose the same star again, or double-click it, to switch the map to it. Scroll or pinch over a star to zoom. Drag to rotate, or pan with two fingers, right-drag or Shift and drag. Focus fits the selection and its links. Back restores the previous camera position in this map.'),tag('p','With the sky selected, use + and − to zoom, Shift and arrows to pan, F to focus, Backspace to go back and Home to reset. Zoom in for full addresses and short readings.'),intro)
  if (document.querySelector('#layer option[value="citations"]')) {
    panel.append(tag('p','In Citations, filter by attribution, work or passage. A verse shows the labels indexed there. × counts entries on the same line. In Reading room, lines group documents by collection. Choose a line for its source. Neither view implies agreement or endorsement.'))
  }
  if (document.querySelector('#layer option[value="writings"]')) panel.append(tag('p','Full writings groups texts by collection. Choose a purple neighbour to read. Search for an opening verse to gather writings at that address.'))
  if (!el('layouts').hidden) {
    panel.append(tag('p','Empyrean follows your chosen book order clockwise from the top, from inner to outer rings. Select a book star for chapters, then a chapter for verses. Use Read to open the selection. The gold Christ symbol opens readings about the Son. Ring distance expresses reading order only.'))
  }
  if (net) {
    const note=document.createElement('p')
    note.textContent='Book links count OpenBible source rows, including uncertain numbering. Chapters and verses show only readable address matches in this edition. A range can connect several stars. Arrows point from source to target. ↔ means both directions. “Within” lists references inside the selection. Scroll through the complete list of connections.'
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

export function atlas(scripture:Scripture, sample:Reader, inspectStar:(target:Place|string,switchTo?:boolean)=>void, open:(p:Place)=>void, inspect:(r:Reader|undefined,edges:Connection[],opener:HTMLElement,p:Place,network?:Network)=>void,
  guide:Guide|null,openHash:(hash:string)=>void,show:(title:string,trigger:HTMLElement)=>HTMLElement,sources?:SourceAccess, changed?:(r:Reader)=>void,endPreview?:()=>void) {
  if (net) attachPublisher(net,scripture)
  const first=scripture.listings[0]
  let reader:Reader | undefined = first ? undefined : sample
  const initialBook=!location.hash && new URLSearchParams(location.search).get('book')
  const firstIndex=first?.contents.findIndex(([code])=>code===initialBook)??-1
  let graph = first ? books(first.source.id,first.contents,0,Math.max(0,firstIndex)) : sky(sample,0)
  let graphics:ReturnType<typeof import('./constellation').renderSky> | undefined
  const canvas=el('space') as HTMLCanvasElement
  el('atlas').hidden=false

  const profile=el('ringProfile') as HTMLSelectElement
  const christ=el('christ')
  const unfold=el('unfold') as HTMLButtonElement
  const taps=starTaps()
  const mobile=matchMedia('(max-width: 44rem), (pointer: coarse)')
  const cosmosHint='Click to read · Click again or double-click to switch stars'
  let concentric=false
  let orbits:Orbit[]|undefined
  let islands:Island[]=[]
  let locate:typeof position=position
  let visibleStars=graph.stars
  let inventory:string[]=[]
  let focus=reader
  let task:AbortController|undefined
  const explore=guide && first?layers(guide,scripture,openHash,show,(data,id)=>{
    task?.abort()
    taps.reset()
    if (graphics) hint()
    graphics?.update(data,data.locate??position)
    graphics?.select(id,false)
  },()=>refresh(),sources):undefined
  function evidence(edges:Connection[],opener:HTMLElement) {
    if (explore?.active()) return explore.details(opener,edges)
    const place=graph.stars.get(graph.selected)!.place
    inspect(reader && new Reader(reader.editions,place),edges,opener,place,net)
  }
  function layout(enabled:boolean) {
    if (enabled===concentric) return
    concentric=enabled
    el('atlas').classList.toggle('empyrean',enabled)
    el('rings').setAttribute('aria-pressed',String(enabled))
    el('freeSky').setAttribute('aria-pressed',String(!enabled))
    christ.hidden=profile.hidden=el('orderInfo').hidden=!enabled
    el('layer').hidden=enabled || !explore
    if (explore?.active()) explore.leave()
    else refresh()
  }
  if (guide && explore) {
    el('layouts').hidden=false
    el('freeSky').onclick=()=>layout(false)
    el('rings').onclick=()=>layout(true)
    christ.onclick=()=>explore.christ(christ)
    profile.append(...guide.profiles.map(p=>{
      const option=new Option(p.title.split(' · ')[0],p.key)
      option.title=p.title
      return option
    }))
    profile.onchange=()=>{
      const other=document.querySelector<HTMLSelectElement>('#profiles select')
      if (other && other.value!==profile.value) {
        other.value=profile.value
        other.dispatchEvent(new Event('change'))
      }
      if (concentric) refresh()
    }
    el('orderInfo').onclick=()=>{
      const p=guide.profiles[profile.selectedIndex]!
      const edition=focus?.edition??first!
      const rows=guide.catalogues[edition.source.id.slice(8)]![p.key]!
      const info=show(p.title,el('orderInfo'))
      info.append(tag('p',edition.title+' · Each printed volume appears once, in the order of its first profile entry. Follow the rings clockwise from the top. The outer rim also holds volumes outside the profile, or linked passages beyond the current group.'),
        external('Profile source',p.url))
      for (const row of rows) {
        if (row.included && row.sources.length && !row.note && !row.disputed && !row.appendix) continue
        const details=[!row.included?'Outside profile':'',!row.sources.length?'Missing in this edition':'',row.disputed?'Local variation':'',row.appendix?'Appendix':'',row.note]
        info.append(tag('p',[row.title,...details].filter(Boolean).join(' · ')))
      }
    }
  }

  function hint() {
    if (!graphics) return
    const view=(el('layer') as HTMLSelectElement).value
    if(!el('arrange').hidden){state.textContent='Tap a group to zoom in · Pinch or scroll for labels';return}
    if(el('atlas').classList.contains('evidenceSky')){state.textContent='Tap to explore · Tap again to centre';return}
    if(view==='figures'){state.textContent='Tap to read · Tap again to switch stars';return}
    if (view==='connections') {
      state.textContent='Choose a connection and open Details for evidence and suggested readings.'
      return
    }
    if (view==='writings') {
      state.textContent='Search by author, title or opening verse · Choose a line to read'
      return
    }
    if (view==='citations' || view==='documents') {
      state.textContent=view==='citations'?'SermonIndex · Search by name, work or verse':'Choose a document to see its source'
      return
    }
    if (mobile.matches && !explore?.active() && (!concentric || level.selectedIndex===2)) {
      state.textContent='Tap to read · Tap again to switch stars'
      return
    }
    state.textContent=!concentric?cosmosHint:[
      'Tap to read · Tap again to switch · Chapters to unfold',
      'Tap to read · Tap again to switch · Verses to unfold',
      'Tap to read · Tap again to switch stars'
    ][level.selectedIndex]!
  }
  mobile.addEventListener('change',()=>{taps.reset();hint()})
  let restoreFilters:{cluster:string,axis:string}|undefined
  function refresh(s=level.selectedIndex,centre=false) {
    taps.reset()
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
    const range=scale===2 && focus?.place.end!==undefined?reference(focus.editions,focus.place):''
    if(range)graph.stars.get(graph.selected)!.label=range
    unfold.hidden=!concentric || scale===2
    unfold.textContent=scale===0?'Chapters ›':'Verses ›'
    hint()
    const base=graph.stars, id=graph.selected
    const edition=focus?.edition??first!
    const source=edition.source
    const enabled=!!net && (!focus || focus.editions===scripture.editions) && mask(net,source.snapshot)!==0
    const mode:Direction=enabled?direction.value as Direction:'both'
    const code=focus?.book.code??first!.contents[base.get(id)!.place.book]![0]
    const index=net?.books.findIndex(b=>b[1]===code)??-1
    el('arrange').hidden=el('cluster').hidden=true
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
    const cluster=el('cluster') as HTMLSelectElement
    const arrange=el('arrange') as HTMLSelectElement
    const scopeKey=JSON.stringify([source.id,id,mode,scale])
    // An interim empty list must not clear a choice before the link shard arrives.
    const requested=cluster.dataset.scope===scopeKey?cluster.value:''
    const axis=arrange.value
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
      const ordered=[...byStar.values()].sort((a,b)=>Number(a.from===a.to)-Number(b.from===b.to))
      const tags=(e:Connection):import('./clusters').Facet[]=>{
        const star=e.group?.star??e.published?.star??base.get(e.from===id?e.to:e.from)
        const place=star?.place
        return [['Book',place?scripture.listings[place.edition]?.contents[place.book]?.[1]:undefined],
          ['Source',e.group?'OpenBible':undefined],['Source',e.published?'WEB notes':undefined],['Source',e.notes?'Publisher':undefined]]
      }
      const edges=clusterPicker(scopeKey,ordered,tags,()=>draw(groups,notice),
        restoreFilters?.cluster??(cluster.hidden?requested:undefined))
      islands=concentric?[]:arrangement(edges.filter(e=>e.from!==e.to).map(e=>({id:e.from===id?e.to:e.from,tags:tags(e)})),()=>draw(groups,notice),
        restoreFilters?.axis??(arrange.hidden?axis:undefined))
      if(notice!=='Checking links…'){
        restoreFilters=undefined
        if(focus && focus.editions===scripture.editions)changed?.(focus)
      }
      hint()
      const count=edges.length
      el('linkCount').textContent=notice || (count ?
        (groups.length?'OpenBible'+(publisher.length||published.size?' + notes':''):published.size?'WEB notes':'Publisher')+' · '+
        count+' linked selections' :
        !bookLinks.hidden?'No local notes':mode==='off'?'No notes here':index<0?'Outside OpenBible':'No matching links')
      if (count) bookLinks.hidden=true
      graph.stars=new Map(base)
      graph.edges=edges.filter(e=>e.from!==e.to)
      related.replaceChildren()
      related.scrollTop=0
      for (const edge of edges) {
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
        link.dataset.star=other.id
        link.title=edge.caption
        const marker=document.createElement('span')
        marker.textContent=number+arrow+' '
        const totalLabel=document.createElement('small')
        totalLabel.textContent=suffix.replace(/^ · /,'')+(g&&!edge.notes&&!pub?' refs':'')
        link.append(marker,other.label,totalLabel)
        link.setAttribute('aria-label',link.textContent+' · '+label)
        link.onclick=()=>evidence([edge],link)
        related.append(link)
      }
      related.hidden=!edges.length
      const units=['book','chapter','star'][scale]!
      const total=graph.stars.size
      inventory=Array.from(base.keys())
      orbits=undefined
      list.replaceChildren()
      if (concentric && guide) {
        const place=base.get(id)!.place
        const rows=guide.catalogues[source.id.slice(8)]![profile.value]!
        const {local,extra}=scale?{local:scope(base,place,scale),extra:[]}:bookOrder(base,source.id,rows)
        const neighbours=graph.edges.map(e=>graph.stars.get(e.from===id?e.to:e.from)!)
        const result=rings(local,extra,id,neighbours,scale===0)
        orbits=result.bands
        const localIds=new Set(local.map(star=>star.id))
        inventory=[source.snapshot,profile.value,String(scale),String(result.page),...localIds]
        const current=result.pages[result.page]??[]
        for (const group of result.pages) {
          const options=group.map(star=>new Option(star.label,star.id))
          if (result.pages.length===1) list.append(...options)
          else {
            const block=tag('optgroup')
            block.label=group[0]!.label+' – '+group.at(-1)!.label
            block.append(...options)
            list.append(block)
          }
        }
        const others=result.outer.filter(star=>!localIds.has(star.id))
        if (others.length) {
          const block=tag('optgroup')
          block.label=scale?'Linked readings':'Outside profile'
          block.append(...others.map(star=>new Option(star.label,star.id)))
          list.append(block)
        }
        const title=edition.title.split(' · ')[0]!
        const count=result.pages.length>1?'Group '+(result.page+1)+' of '+result.pages.length:
          !localIds.has(id)?'Outside profile':local.length+' local '+units+(local.length===1?'':'s')
        el('skyEdition').textContent=title+' · '+count
        visibleStars=new Map([...current,...result.outer].map(star=>[star.id,star]))
      } else {
        el('skyEdition').textContent=edition.title+' · '+total+' '+units+(total===1?'':'s')
        list.append(...Array.from(graph.stars.values(),star=>new Option(star.label,star.id)))
        visibleStars=graph.stars
      }
      locate=islands.length>1?groupLayout(id,islands,[...visibleStars.keys()]):position
      graphics?.update({stars:visibleStars,edges:graph.edges,islands},locate,inventory,orbits)
      list.value=id
      const title=range||list.selectedOptions[0]?.text||''
      el('readStar').textContent=title.length<=20?'Read '+title:'Read selection'
      el('readStar').setAttribute('aria-description','Open '+title+' in the reader')
      graphics?.select(id,centre && !concentric)
      centre=false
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
  function read(id:string,preview=false) {
    if (explore?.active()) return explore.choose(id)
    const place=graph.stars.get(id)!.place
    const current=focus?.place
    const target=current?.end!==undefined && current.edition===place.edition && current.book===place.book &&
      current.chapter===place.chapter && current.verse===place.verse ? current : place
    if(preview)inspectStar(target)
    else open(target)
  }
  list.onchange=()=>explore?.active()?explore.choose(list.value,true):choose(list.value)
  function choose(id:string,centre=true) {
    if (id===graph.selected) return
    const star=graph.stars.get(id)!
    if (reader) focus=new Reader(reader.editions,star.place)
    else if(scripture.editions[star.place.edition]?.books.length)focus=reader=new Reader(scripture.editions,star.place)
    else graph=books(first!.source.id,first!.contents,0,star.place.book)
    refresh(level.selectedIndex,centre)
  }
  direction.onchange=el('retryLinks').onclick=()=>refresh()
  level.onchange=()=>drill(level.selectedIndex)
  unfold.onclick=()=>drill(level.selectedIndex+1)
  function drill(scale:number) {
    if (concentric) list.focus({preventScroll:true})
    if (focus) return refresh(scale)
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
  const showSource:MapSource=(view,query,id,neighbour)=>{
    if (!sources || !explore) return
    if (concentric) layout(false)
    explore.showSource(view,query,id,neighbour)
  }
  const params=new URLSearchParams(location.search)
  const view=params.get('view')
  if (explore && view==='empyrean') {
    const order=params.get('profile')
    if(order && Array.from(profile.options).some(o=>o.value===order))profile.value=order
    layout(true)
  }
  else if (!location.hash && explore && view==='constellation'){
    if(!explore.centre(params.get('id')??'',false)){
      refresh()
      el('linkCount').textContent='This star is unavailable in this release.'
    }
  }
  else if (!location.hash && explore && guide && view==='figures') {
    const id=params.get('id')
    if (id && (people.has(id)||guide.layers.searches.some(([key,kind])=>key===id && (kind==='persons' || kind==='revelation'))))
      explore.show(id)
    else refresh()
  }
  else if (!location.hash && explore && view==='connections') {
    if (!explore.startConnections(params.get('id')??'',(params.get('q')??'').slice(0,300))) refresh()
  }
  else if (!location.hash && explore && sources && ((sources.load && (view==='citations' || view==='documents')) || (view==='writings' && sources.writings)))
    showSource(view,(params.get('q')??'').slice(0,300),params.get('id')??'')
  else if (!location.hash && explore && view && ['phrases','fathers','tradition','worship','writers','paths'].includes(view))
    explore.restoreTopic(view,params.get('id')??'')
  else refresh()
  function unavailable() {
    graphics=undefined
    christ.style.cssText=''
    el('skyNav').hidden=el('skyPreview').hidden=el('camera').hidden=canvas.hidden=true
    el('labels').replaceChildren()
    el('atlas').classList.add('textSky')
    state.textContent='3D is unavailable. Choose a reading from the list below or open the library.'
    state.className='fallback'
  }
  function pickStar(id:string,double:boolean) {
    taps.pick(id,double,()=>{
      if(explore?.active()){
        if(id.startsWith('#v1/'))inspectStar(id)
        else explore.inspect(id)
      }else read(id,true)
    },()=>{
      endPreview?.()
      if(explore?.active()){
        if(id.startsWith('#v1/'))return inspectStar(id,true)
        explore.switchStar(id)
      }else{
        choose(id,false)
        // A cold landing map has book names only. Resolve the selected book
        // for Bible reader and sharing without unfolding a different scale.
        if(!focus)drill(0)
      }
      graphics?.fly(id)
    })
  }
  // No scene, graphics dependency or network request is required by a standalone copy.
  void import('./constellation').then(({renderSky})=>{
    graphics=renderSky(canvas,pickStar,edges=>evidence(edges,canvas),unavailable,(id,signal)=>{
      if(explore?.active())return excerpt(scripture,id,signal)
      const p=visibleStars.get(id)?.place
      if(!p||!first)return Promise.resolve('')
      return excerpt(scripture,id,signal,p)
    },id=>pickStar(id,false))
    if (explore?.active()) explore.redraw()
    else {
      graphics.update({stars:visibleStars,edges:graph.edges,islands},locate,inventory,orbits)
      graphics.select(graph.selected,false)
    }
    el('camera').hidden=false
    hint()
  }).catch(unavailable)
  function sync(next:Reader,verses=false) {
    taps.reset()
    focus=reader=next
    const external=next.editions!==scripture.editions
    if (external && concentric) layout(false)
    el('layouts').hidden=external || !explore
    el('layer').hidden=concentric || external || !explore
    if (explore?.active()) {
      if (!external && !verses) return
      explore.leave()
    }
    if (verses || next.place.verse!==null) refresh(2)
    else if (next.place.chapter>0 && level.selectedIndex===0) refresh(1)
    else refresh()
  }
  const snapshot=()=>graphics?.snapshot()
  function restoreHub(id:string,rings:boolean,figure:boolean,camera:ReturnType<typeof snapshot>){
    layout(rings)
    if(figure)explore?.show(id)
    else {
      if(explore?.active())explore.leave()
      refresh(0)
      if(graph.stars.has(id))choose(id)
    }
    if(camera)graphics?.resume(camera)
  }
  return Object.assign(sync,{paint:()=>graphics?.draw(),snapshot,restoreHub,filters:(cluster:string,axis:string)=>{restoreFilters={cluster,axis}},selection:()=>explore?.active()?undefined:focus,layout,showSource,showTopic:(id:string)=>{
    if (concentric) layout(false)
    explore?.show(id)
  }})
}
