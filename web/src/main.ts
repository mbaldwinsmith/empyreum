import {share,startHere,topicURL} from './discovery'
import examples from './reading-examples.v1.json'
import {presentGuide,nameQuery} from './saints'
import { readerURL } from './site'
import {edition as semanticEdition} from './semantic-pin.json'
import {people,available,type Person} from './figures'
import {pins,type FigureAccess} from './figure-view'
import {living} from './living'
import {parseQuery,titleRank} from './query-plan'
import {nativeResults} from './native-results'
import {catenaAvailable,catenaSearch,offerFullText} from './universal'
import {printedAvailable,printedSearch} from './printed'
import { concordance, index as patristicIndex, hasIndex } from './concordance'
import { writingTarget, serviceMatches } from './journeys'
import {backup} from './backup'
import {discoveryQuery,group,witnesses} from './discover'
import { released,early } from './early'
import { writingId } from './writing-sky'
import { reviewPanel } from './supplement'
import { historyReader } from './history-panel'
import { sourcePanel } from './source-panel'
import { bindConnectionTools, catalogue, connectionDetail, connectionsFor } from './connections'
import { reverseTopics, topics } from './layers'
import { publisherPanel } from './publisher'
import { compare, type PairPosition } from './compare'
import { browse, dual, tag, trails, type Guide } from './guide'
import { correction } from './correction'
import { thread } from './thread'
import './style.css'
import './clarity.css'
import {thumbControls} from './pilgrim'
import {bindReader, refreshChain, leaveChain, restoreReaderTool} from './catena'
import { lectio } from './lectio'
import { search } from './search'
import { networkPanel } from './network-panel'
import { wholeSky } from './whole-sky'
import {parallelPlace,type Routes} from './parallel-place'
import { atlas, key, net } from './atlas'
import { openWords } from './words'
import { fragment, groups, parseRoute, reference, resolve } from './places'
import { renderReferences } from './references'
import { Shelf } from './storage'
import { Scripture, directory } from './scripture'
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
let syncSky: ReturnType<typeof atlas> | undefined
const libraryVisible = (show:boolean) => {
  el('welcome').hidden = !show
  button('library').setAttribute('aria-expanded',String(show))
}
let whole:ReturnType<typeof wholeSky>|undefined
// A reading opened from a star owns a separate cursor. Keep the live map,
// including its camera, selected range and filters, mounted behind it.
let inspection:{url:URL,previous:Reader,resume?:()=>void}|undefined
// Borrow the explorer's grid cell, including its responsive sizing. The
// canvas never moves and the original controls retain their scroll state.
const workspace=el('workspace'),expandReader=button('expandReader')
const sheetSize=document.createElement('button')
sheetSize.id='sheetSize'
sheetSize.textContent='Less'
sheetSize.setAttribute('aria-controls','readerBody')
sheetSize.setAttribute('aria-expanded','true')
sheetSize.title='Switch between a compact preview and half-screen reading'
expandReader.before(sheetSize)
const readerSlot=document.createComment('reader')
workspace.before(readerSlot)
function dockReader(dock:boolean){
  const preview=!!inspection && !inspection.resume
  expandReader.hidden=!preview
  expandReader.textContent=dock?'Expand':'Split'
  expandReader.setAttribute('aria-expanded',String(!dock))
  workspace.classList.toggle('docked',dock)
  if(!preview){
    workspace.classList.remove('tight','half')
    sheetSize.textContent='Less'
    sheetSize.setAttribute('aria-expanded','true')
  }
  if(dock)el('atlas').append(workspace)
  else if(workspace.parentElement===el('atlas'))readerSlot.after(workspace)
  if(syncSky)button('home').textContent=preview?'Close':'← Map'
}
function clearInspection(){
  inspection=undefined
  readingAnchor=undefined
  dockReader(false)
}
const readingBody=el('readerBody')
function firstLine(){
  // Ignore the previous paragraph's padding and partial trailing line.
  const top=Math.max(readingBody.getBoundingClientRect().top,workspace.getBoundingClientRect().top)
  return Array.from(passages.querySelectorAll('bdi')).find(text=>text.getBoundingClientRect().bottom>top+12)?.parentElement??undefined
}
let readingAnchor:Element|undefined
let lastWidth=0,lastHeight=0
function trackLine(){
  // A rotation can reset one scroll container before ResizeObserver runs.
  if(workspace.hidden || lastWidth!==readingBody.clientWidth || lastHeight!==readingBody.clientHeight)return
  readingAnchor=firstLine()
  if(!readingAnchor || !reader || reader.selected || !online())return
  const i=Array.prototype.indexOf.call(passages.children,readingAnchor)
  const line=reader.chapter.verses[i]
  if(line)void shelf.saveAnchor(fragment(reader),line.id)
}
readingBody.addEventListener('scroll',trackLine)
workspace.addEventListener('scroll',trackLine)
new ResizeObserver(()=>{
  if(workspace.hidden||!readingBody.clientWidth)return
  const changed=lastWidth && lastWidth!==readingBody.clientWidth
  lastWidth=readingBody.clientWidth
  lastHeight=readingBody.clientHeight
  if(changed && readingAnchor?.isConnected)readingAnchor.scrollIntoView({block:'start'})
}).observe(readingBody)
sheetSize.onclick=()=>{
  const line=firstLine()
  const tight=workspace.classList.toggle('tight')
  workspace.classList.toggle('half',!tight)
  sheetSize.textContent=tight?'Half':'Less'
  sheetSize.setAttribute('aria-expanded',String(!tight))
  line?.scrollIntoView({block:'start'})
  sheetSize.focus({preventScroll:true})
}
expandReader.onclick=()=>{
  readingAnchor=firstLine()
  dockReader(!workspace.classList.contains('docked'))
  lastWidth=readingBody.clientWidth
  readingAnchor?.scrollIntoView({block:'start'})
  expandReader.focus({preventScroll:true})
}
function endPreview(){
  if(el('loading').parentElement===el('atlas'))idle()
  if(inspection && !inspection.resume)returnToSky()
}
thumbControls(endPreview)
el('layouts').addEventListener('click',endPreview,true)
function returnToSky(){
  if(!inspection)return
  const {url,previous,resume}=inspection
  clearInspection()
  reader=previous
  el('workspace').hidden=true
  libraryVisible(false)
  writeURL(url,true)
  if(resume)return resume()
  if(whole?.active())whole.back()
  else el('space').focus({preventScroll:true})
}
function inspectStar(target:Place|string,switchTo=false,resume?:()=>void){
  const local=!whole?.active() && syncSky?.selection()
  const editions=local && typeof target!=='string'?local.editions:scripture.editions
  const show=(p:Place)=>{
    const cursor=new Reader(editions,p)
    if(switchTo){
      syncSky?.(cursor,true)
      refreshMapAddress()
      return
    }
    const replacing=!!inspection
    // Landing maps and figure hubs have no passage fragment to restore.
    if(!replacing&&!resume&&!location.hash&&!whole?.active()&&['scripture','figures'].includes(select('layer').value)){
      const hub={id:select('stars').value,camera:syncSky?.snapshot(),rings:el('atlas').classList.contains('empyrean'),figure:select('layer').value==='figures'}
      try{history.replaceState({hub},'')}catch{/* History may be disabled. */}
    }
    inspection??={url:new URL(location.href),previous:reader,...(resume?{resume}:{})}
    reader=cursor
    dockReader(!resume)
    el<HTMLDetailsElement>('controls').open=false
    enter(null,replacing)
    if(!resume && document.documentElement.classList.contains("stackSky"))workspace.scrollIntoView({block:"start"})
  }
  if(typeof target!=='string' && editions!==scripture.editions)return show(target)
  const index=typeof target==='string'?scripture.match(target):target.edition
  if(index<0)return feedback('This edition is unavailable.')
  void loading('Opening passage…',async signal=>{
    await scripture.index(index,signal)
    const p=typeof target==='string'?resolve(scripture.editions,target):target
    if(!p)throw Error('Missing passage')
    await scripture.read(p,signal)
    return p
  },show,!resume)
}
function skyHome(verses=false,returnToField=false) {
  if(inspection && !verses)return returnToSky()
  clearInspection()
  if(location.hash)writeURL(new URL(location.pathname,location.href),false)
  el('workspace').hidden=true
  libraryVisible(false)
  if (returnToField && whole?.active() && !el('layouts').hidden) {
    const selected=whole.selection()
    if(online() && selected && fragment(new Reader(scripture.editions,selected))!==fragment(reader))
      return void whole.show(reader.place.edition,reader.place)
    whole.back()
    refreshMapAddress()
    return
  }
  whole?.exit()
  if (reader && verses) syncSky?.(reader,true)
  refreshMapAddress()
  select('stars').focus({preventScroll:true})
}
// One navigation tree keeps the desktop rail and modal menu in sync.
const drawer=el<HTMLDialogElement>('drawer')
const destinations=el('destinations')
const compact=matchMedia('(max-width: 66rem)')
function placeMenu() {
  const host=compact.matches||document.documentElement.classList.contains('compactNav')?drawer:el('rail')
  if(destinations.parentElement===host)return
  drawer.close()
  host.append(destinations)
}
placeMenu()
compact.addEventListener('change',placeMenu)
button('menu').onclick=()=>drawer.showModal()
button('closeMenu').onclick=()=>drawer.close()
destinations.addEventListener('click',e=>{
  if (drawer.open && e.target instanceof Element && e.target.closest('button,a')) drawer.close()
},true)
button('skyHome').onclick=()=>skyHome()
button('readBible').onclick=()=>{
  if(workspace.classList.contains('docked'))return expandReader.click()
  const r=skySelection()
  if(el('workspace').hidden && r?.editions===scripture.editions && (!online()||fragment(r)!==fragment(reader)))
    return openEdition(r.place.edition,'',false,r.place)
  if (reader) enter(null,false)
  else if (scripture.listings.length && scripture.match(shelf.last)>=0) button('continue').click()
  else if (el('welcome').hidden) button('library').click()
  else button('closeLibrary').focus()
}
button('closeLibrary').onclick=()=>skyHome()
button('library').onclick=()=>{
  if (el('welcome').hidden) {
    address('')
    welcome(true)
    button('closeLibrary').focus()
  } else skyHome()
}
button('key').onclick=()=>{
  showPanel('key','Sky key')
  key(panel)
}
document.addEventListener('keydown',event=>{
  if (document.querySelector('#living[open]') || drawer.open || document.querySelector("#chain[open],#appearancePanel[open]")) return
  if (event.key.toLowerCase()==='k' && (event.ctrlKey||event.metaKey) && !event.altKey && !event.repeat &&
      syncSky && !pending && !dialog.open && !quiet.open && !button('skyFind').hidden &&
      !(event.target instanceof Element && event.target.closest('input,select,textarea,[contenteditable]'))) {
    event.preventDefault()
    const trigger=document.activeElement
    openSearch()
    if(trigger instanceof HTMLElement && trigger!==document.body)opener=trigger
  }
  if (event.key==='Escape' && !quiet.open && syncSky && !dialog.open && !pending &&
      (!el('workspace').hidden || !el('welcome').hidden) &&
      !(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)) {
    skyHome(false,true)
  }
})
let hits: Hit[] = []
const scripture = new Scripture(JSON.parse(document.getElementById('scripture')?.textContent || '[]'))
let offlineReader: Reader | undefined
const offlineCopy = () => !!reader && reader === offlineReader
const guide:Guide|null=JSON.parse(document.getElementById('guide')?.textContent||'null')
if(guide)presentGuide(guide)
const routes:Routes=JSON.parse(document.getElementById('reading-routes')?.textContent||'{}')
const online = () => reader?.editions === scripture.editions
let pending: AbortController | undefined

function idle() {
  pending?.abort()
  pending = undefined
  el('loading').hidden = true
  if(el('loading').parentElement===el('atlas'))document.querySelector('main')!.before(el('loading'))
  document.querySelector('main')!.inert = false
}

function resetChoices() {
  if (!reader || el('workspace').hidden) return
  for (const id of ['edition', 'book', 'chapter'] as const) select(id).selectedIndex = reader.place[id]
}

button('cancel').onclick = () => {
  idle()
  resetChoices()
  if (!el('welcome').hidden) welcome(true)
}

async function loading<T>(message: string, prepare: (signal: AbortSignal) => Promise<T>,
                          done: (value: T) => void, dock=false) {
  idle()
  const task = new AbortController()
  pending = task
  el('loading').querySelector('span')!.textContent = message
  el('loading').hidden = false
  if(dock)el('atlas').append(el('loading'))
  else document.querySelector('main')!.inert = true
  button('cancel').focus({ preventScroll: true })
  let value: T
  try {
    value = await prepare(task.signal)
  } catch {
    if (task.signal.aborted) return
    idle()
    resetChoices()
    const error = 'Unable to load or verify this reading. Check your connection and try again.'
    if(dock){showPanel('skyHome','Reading unavailable');panel.textContent=error}
    else if (el('workspace').hidden) { welcome(true); status.textContent = error }
    else feedback(error)
    return
  }
  if (task.signal.aborted) return
  idle()
  done(value)
}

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
  if(workspace.classList.contains('docked'))dockReader(false)
  el<HTMLDetailsElement>('controls').open=true
  select('edition').focus({ preventScroll: true })
  el('readerBody').scrollTop = 0
  el('workspace').scrollTop = 0
  window.scrollTo(0, 0)
}

function source() {
  el('credit').hidden = !reader.evidence
  button('source').setAttribute('aria-expanded', String(!!reader.evidence))
}

function mark() {
  el('editionGap').hidden=true
  refreshChain(reader, online() && !!historyPanel.sky)
  if(!inspection)syncSky?.(reader)
  if (el('layouts').hidden) whole?.exit()
  tools()
  el('amend').replaceChildren()
  el('numbering').hidden=true
  if (online() && guide) {
    const label=dual(guide,scripture,reader)
    el('numbering').hidden=!label
    el('numbering').textContent='Also numbered · '+label
    const v=reader.selected
    el('amend').append(correction({id:fragment(reader),revision:reader.edition.source.snapshot,
      claim:reader.edition.title+' · '+reference(reader.editions,reader.place)+
        (v && reader.place.end===undefined?' · '+v.text:'')}))
  }
  const { place } = reader
  select('verse').selectedIndex = (place.verse ?? -1) + 1
  el('position').textContent = reference(reader.editions, place)
  button('back').disabled = !reader.previous
  passages.querySelector('.skipTools')?.remove()
  passages.querySelector('[aria-current]')?.removeAttribute('aria-current')
  passages.querySelectorAll('.in-range').forEach(line => line.classList.remove('in-range'))
  if (place.end !== undefined) {
    for (let i = place.verse! + 1; i <= place.end; i++) passages.children[i]!.classList.add('in-range')
  }
  if (place.verse !== null) {
    const current = passages.children[place.verse]!
    current.setAttribute('aria-current', 'location')
    const skip = document.createElement('a')
    skip.href = '#position'
    skip.className = 'skipTools'
    skip.textContent = 'Reading tools ↑'
    skip.onclick = event => {
      event.preventDefault()
      button('position').focus()
    }
    current.append(skip)
  }
}

function display() {
  const { edition, book, chapter, place } = reader
  el('results').hidden = true
  el('hits').replaceChildren()
  hits = []
  query.value = ''
  const names = [...new Set(reader.titles.map(t => t.names[0]!))]
  el('named').hidden = !names.length
  el<HTMLDetailsElement>('named').open = false
  el('names').replaceChildren(...names.map(name => option(name, () => {
    query.value = name
    el<HTMLDetailsElement>('named').open = false
    el<HTMLFormElement>('find').requestSubmit()
  })))
  el('reading').hidden = false
  select('edition').selectedIndex = place.edition
  choices('book', edition.books.map(b => b.name), place.book)
  choices('chapter', book.chapters.map(c => c.label), place.chapter)
  choices('verse', ['All', ...chapter.verses.map(v => v.label)], 0)
  el('credit').textContent = [edition.source.credit, edition.notice].filter(Boolean).join(' · ')
  source()
  button('sharePassage').hidden=!online()
  button('refs').hidden = offlineCopy()
  button('compare').hidden=el('profileBox').hidden=!online() || !guide
  el('singleCopy').hidden=!offlineCopy()
  if (guide && online()) browse(guide,reader,el('profiles'),(book,chapter)=>
    jump({edition:reader.place.edition,book,chapter,verse:null}))
  el('phraseOptions').hidden = !online()
  if (online()) {
    const item = scripture.listings[place.edition]!
    const link = document.createElement('a')
    link.href = item.terms
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.textContent = 'Source notice at eBible.org ↗'
    el('credit').textContent = edition.source.credit + ' · ' + edition.notice.split('Source notice at ')[0]
    el('credit').append(link)
  }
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
      reader.go({ ...reader.place, end: undefined, verse: i })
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
      if (!online() && !offlineCopy()) line.append('Publisher’s note · ')
    }
    line.append(text)
    content.append(line)
  })
  passages.replaceChildren(content)
  mark()
}

function locate() {
  const index = reader.place.verse
  if(workspace.classList.contains('docked')){
    const target=index===null?el('heading'):passages.children[index] as HTMLElement
    target.focus({preventScroll:true})
    if(index===null)el('readerBody').scrollTop=0
    else target.scrollIntoView({block:'start'})
    readingAnchor=firstLine()
  }
  else if (index === null) focus(el('heading'))
  else focus(passages.children[index] as HTMLElement, 'center')
}

function jump(place: Place, control?: string, after?:()=>void) {
  const show = () => {
    reader.go(place)
    remember()
    display()
    if (control && !reader.selected) select(control).focus({ preventScroll: true })
    else locate()
    after?.()
  }
  if (online()) void loading('Opening chapter…', signal => scripture.read(place, signal), show,workspace.classList.contains('docked'))
  else show()
}

function resume() {
  libraryVisible(false)
  el('workspace').hidden = false
  if (reader.place.verse === null && !syncSky) controls()
  else locate()
}

const shelf = new Shelf()
const dialog = el<HTMLDialogElement>('panel')
const panel = el('panelBody')
const quiet = el<HTMLDialogElement>('quiet')
let opener: HTMLElement | null = null
let notice: number | undefined

function feedback(message: string) {
  window.clearTimeout(notice)
  el('feedback').textContent = message
  notice = window.setTimeout(() => { el('feedback').textContent = '' }, 5000)
}

function parallels() {
  if (!online()) return []
  const {verse,end}=reader.place
  const ids=new Set((verse===null?reader.chapter.verses:reader.chapter.verses.slice(verse,(end??verse)+1)).map(v=>v.id))
  return (scripture.listings[reader.place.edition]?.parallels??[]).filter(group=>
    group.some(([source,id])=>source===reader.edition.source.id && ids.has(id)))
}

function tools() {
  const marked = shelf.marks.has(fragment(reader))
  button('save').textContent = marked ? 'Saved ✓' : 'Save'
  button('save').setAttribute('aria-pressed', String(marked))
  const { outgoing, incoming, unresolved } = groups(reader)
  const count = outgoing.length + incoming.length + unresolved.length + parallels().length
  button('refs').textContent = 'References' + (count ? ' · ' + count : '')
}

function showPanel(id: string, title: string) {
  delete panel.dataset.mapConnection
  opener = button(id)
  el('panelTitle').textContent = title
  panel.replaceChildren()
  dialog.showModal()
  dialog.scrollTop = 0
}

let linkTask:AbortController|undefined
let endCompare:(()=>void)|undefined
let pairReturn:PairPosition & {key:string,place:Place}|undefined
button('compare').onclick=()=>openPairs()
function openPairs(restore?:PairPosition){
  if (!guide || !online()) return
  showPanel('compare','Compare editions')
  dialog.classList.add('comparison')
  endCompare=compare(panel,guide,reader,scripture,(p,position)=>{
    pairReturn={key:fragment(reader),...position,place:p}
    closePanel(false)
    openEdition(p.edition,'',false,p)
  },index=>parallelPlace(reader,scripture,index,guide,net,routes),restore)
}
function openGuide(hash:string) {
  const index=scripture.match(hash)
  if (index<0) return
  if (quiet.open) quiet.close()
  if (dialog.open) closePanel(false)
  openEdition(index,hash)
}
const review=reviewPanel(openGuide,button('returnYear'))
function year(trigger:string) {
  showPanel(trigger,'Liturgical Year & Apostolic Fathers')
  review(panel,trigger==='returnYear'?review.origin()?.target:undefined)
}
button('year').onclick=()=>year('year')
button('returnYear').onclick=()=>year('returnYear')
const historyPanel=historyReader(scripture,openGuide,(...args)=>{
  if (dialog.open) closePanel(false)
  skyHome()
  syncSky?.showSource(...args)
})
if (document.querySelector('meta[name="early-release"]')) button('year').hidden=false
bindReader(()=>reader,historyPanel.sky?.directory,async(r,index,signal)=>{
  const place=await destination(r,index,signal)
  return place?new Reader(scripture.editions,place):null
})
let cosmos:ReturnType<typeof living>|undefined
const figureAccess:FigureAccess|undefined=guide&&available(scripture)>=0?{
  scripture,writings:historyPanel.sky,
  selected:()=>select('layer').value==='figures'?people.get(select('stars').value):undefined,
  map:()=>skyHome(),
  select:p=>{
    if(!el('welcome').hidden)skyHome()
    if(select('layer').value!=='figures'||select('stars').value!==p.id)syncSky?.showTopic(p.id)
  },
  read:(hash,p,resume)=>{
    el<HTMLDialogElement>('living').close()
    const back=button('returnFigure')
    back.hidden=false
    back.textContent='← '+p.name+' · Figure'
    back.onclick=()=>cosmos?.resume(resume)
    openGuide(hash)
  }
}:undefined
if(document.getElementById('cosmos-connections')){
  button('quickCosmos').hidden=false
  button('quickCosmos').onclick=()=>{button('quickCosmos').focus();button('livingOpen').click()}
  button('livingOpen').hidden=false
  cosmos=living(button('livingOpen'),figureAccess,historyPanel.sky?.directory,(hash,resume)=>inspectStar(hash,false,resume))
  button('peopleOpen').hidden=!figureAccess
  button('peopleOpen').onclick=()=>cosmos?.directoryView()
}
if (historyPanel.published) button('openHistory').querySelector('span')!.textContent='History & writings'
let reception:{hash:string,writing:string,filters:Partial<import('./history').ReceptionFilters>}|undefined
function showHistory(r?:Reader,writing?:string|null) {
  showPanel(r?'refs':'openHistory','History')
  const host=document.createElement('div')
  panel.append(host)
  const origin=review.origin()
  if(r && r.editions===scripture.editions && historyPanel.published){
    const link=document.createElement('a')
    const hash=fragment(r)
    const params=new URLSearchParams(location.search)
    if(reception?.hash!==hash || writing!==undefined){
      reception={hash,writing:'',filters:writing===undefined?{}:{
        collection:params.get('collection')??'',kind:params.get('kind')??'',
        century:params.get('century')??'',chronology:params.get('order')==='date'
      }}
    }
    const state=reception
    const href=(path?:string)=>{
      state.writing=path??''
      const url=readingURL(r)
      url.searchParams.set('reception','1')
      if(path)url.searchParams.set('writing',path)
      for(const key of ['collection','kind','century'] as const){
        const value=state.filters[key]
        if(value)url.searchParams.set(key,value)
      }
      if(state.filters.chronology)url.searchParams.set('order','date')
      return url.href
    }
    writing??=state.writing
    link.hidden=true
    link.textContent=origin?.hash===fragment(r)?'Link to this service reading in History':'Link to this passage in History'
    panel.prepend(link)
    const target=writing?writingTarget(writing):undefined
    if(writing && !target)link.after(' The linked writing is unavailable in this release.')
    historyPanel.show(host,r,target?.id,target?.line,undefined,Object.assign(href,{
      filters:state.filters,update:(filters:import('./history').ReceptionFilters)=>{
        state.filters=filters
        link.hidden=false
        link.href=href()
      }
    }))
  } else historyPanel.show(host,r)
}
button('openHistory').onclick=()=>{
  const r=el('workspace').hidden?skySelection():reader
  showHistory(r?.editions===scripture.editions?r:undefined)
  opener=button('openHistory')
}
const records=catalogue()
// Keep the detail and its navigation stack mounted beneath the quiet dialog.
// Only an explicit save writes a revision to the existing local shelf.
bindConnectionTools((host,c)=>{
  const controls=tag('div')
  controls.className='hist-row'
  const note=tag('small')
  note.role='status'
  const save=option('Save connection',async()=>{
    const checked=!shelf.paths.has(c.revision)
    await shelf.savePath(c.revision,checked)
    save.setAttribute('aria-pressed',String(checked))
    note.textContent=checked?(shelf.persistent?'Saved on this device. Open Connections, then Saved connections.':'Saved for this session only.'):'Removed from saved connections.'
  })
  save.setAttribute('aria-pressed',String(shelf.paths.has(c.revision)))
  controls.append(save)
  const pick=tag('select')
  pick.setAttribute('aria-label','Passage for Lectio')
  for(const [label,hash] of c.passages)pick.add(new Option(label,hash))
  if(c.passages.length){
    if(c.passages.length>1)controls.append(pick)
    const read=option('Open in Lectio',async()=>{
      const hash=pick.value, index=scripture.match(hash)
      const outer=host.closest('dialog')
      const job=new AbortController()
      const stop=()=>job.abort()
      outer?.addEventListener('close',stop,{once:true})
      read.disabled=pick.disabled=true
      note.textContent='Opening Scripture…'
      try{
        if(index<0)throw Error()
        await scripture.index(index,job.signal)
        const place=resolve(scripture.editions,hash)
        if(!place)throw Error()
        await scripture.read(place,job.signal)
        if(!read.isConnected || job.signal.aborted || pick.value!==hash || quiet.open)return
        const chosen=new Reader(scripture.editions,place)
        note.textContent=''
        const top=outer?.scrollTop
        const link=el<HTMLAnchorElement>('quietLink')
        link.hidden=false
        link.href='?quiet=1'+fragment(chosen)
        quiet.addEventListener('close',()=>{
          if(!read.isConnected)return
          if(outer && top!==undefined)outer.scrollTop=top
          read.focus({preventScroll:true})
        },{once:true})
        lectio(chosen,refs=>refs.append(tag('p','From '+c.title),tag('p',c.citation)))
      }catch{
        if(!job.signal.aborted)note.textContent='This reading could not be verified. Please try again.'
      }finally{
        outer?.removeEventListener('close',stop)
        read.disabled=false
        pick.disabled=false
        if(outer?.open && read.isConnected && !quiet.open && document.activeElement===document.body)
          read.focus({preventScroll:true})
      }
    })
    controls.append(read)
  }
  host.append(controls,note)
})
const desertGroup='Sayings of the Desert'
const sources=sourcePanel(scripture,openGuide,(view,query,id,neighbour)=>{
  if (quiet.open) quiet.close()
  if (dialog.open) closePanel(false)
  skyHome()
  syncSky?.showSource(view,query,id,neighbour)
},records.some(c=>c.group===desertGroup)?()=>{
  const trigger=opener
  sources.cancel()
  browseConnections(desertGroup)
  opener=trigger
}:undefined)
function sourceIndex(trigger:HTMLElement,r?:Reader) {
  showPanel('sourceIndex','Fathers and Tradition')
  opener=trigger
  sources.show(panel,r)
}
if (sources.published) button('sourceIndex').querySelector('span')!.textContent='Fathers & Tradition'
button('sourceIndex').onclick=()=>sourceIndex(button('sourceIndex'))
// Browse the released catalogue independently of graph rendering.
button('connections').hidden=!records.length
button('connections').onclick=()=>browseConnections()
function browseConnections(initial='') {
  showPanel('connections','Reviewed connections')
  const groups=document.createElement('select')
  groups.setAttribute('aria-label','Collection')
  groups.add(new Option('All collections · '+records.length,''))
  for (const name of new Set(records.map(c=>c.group)))
    groups.add(new Option(name+' · '+records.filter(c=>c.group===name).length,name))
  const saved='@saved'
  if(shelf.paths.size)groups.add(new Option('Saved connections',saved))
  const list=document.createElement('div')
  list.className='skyResults'
  const first=tag('section')
  first.className='firstReadings'
  const cards=examples.flatMap(example=>{
    const c=records.find(c=>c.id===example.id)
    if(!c || !c.passages.length)return []
    const choose=option(example.title,()=>{
      const back=option('← Guided examples',()=>{
        panel.replaceChildren(groups,first,list)
        browseRecords()
        choose.focus()
      })
      panel.replaceChildren(back,tag('p',example.prompt))
      connectionDetail(panel,c,openGuide,historyPanel.sky)
    })
    return [choose]
  })
  const resumePaths=option('Saved connections',()=>{
    groups.value=saved
    browseRecords()
    groups.focus()
  })
  first.append(resumePaths,tag('h3','Try a connection'),...cards)
  function browseRecords() {
    if(shelf.paths.size && !Array.from(groups.options).some(o=>o.value===saved))
      groups.add(new Option('Saved connections',saved))
    resumePaths.hidden=!shelf.paths.size
    first.hidden=!!groups.value || (!cards.length && resumePaths.hidden)
    list.replaceChildren()
    for (const c of records) {
      if (groups.value===saved ? !shelf.paths.has(c.revision) : groups.value && c.group!==groups.value) continue
      const row=option(c.title,()=>{
        const back=option('← Connections',()=>{
          panel.replaceChildren(groups,first,list)
          browseRecords()
          const restored=Array.from(list.querySelectorAll('button')).find(b=>b.textContent===row.textContent)
          ;(restored??groups).focus()
        })
        panel.replaceChildren(back)
        if (guide && !el('layouts').hidden)
          panel.append(option('Show in Cosmos',()=>{closePanel(false);skyHome();syncSky?.showTopic(c.id)}))
        connectionDetail(panel,c,openGuide,historyPanel.sky)
      })
      const group=document.createElement('strong')
      group.textContent=c.group+' · '+c.category
      row.prepend(group)
      list.append(row)
    }
    if(!list.childElementCount)list.append(tag('p','No saved connections in this release.'))
  }
  groups.value=initial
  groups.onchange=browseRecords
  panel.append(groups,first,list)
  browseRecords()
  if(initial) groups.focus()
}
const threads = document.getElementById('threads')?.textContent
let endThread: (()=>void) | undefined
let threadOrigin=''
function traceThread(hash='') {
  if (!threads) return
  threadOrigin=hash?(new URLSearchParams(location.search).get('returnTo')??''):location.hash
  const current=el('workspace').hidden?skySelection():reader
  const selection=!hash && current?.editions===scripture.editions?current.place:undefined
  showPanel('thread','Golden Thread')
  const guided=guide?trails(guide,openGuide):undefined
  if (guided && sources.published) guided.prepend(option('Browse Fathers and Tradition',()=>{
    closePanel(false)
    sourceIndex(button('thread'))
  }))
  endThread=thread(panel,scripture,JSON.parse(threads),hash,address,p=>{
    closePanel(false)
    openEdition(p.edition,'',false,p)
  },guided,selection,threadOrigin)
}
button('thread').hidden=!threads
button('thread').onclick=()=>traceThread()

function closePanel(restore = true) {
  sources.cancel()
  historyPanel.cancel()
  linkTask?.abort()
  if (endCompare) {
    endCompare()
    endCompare=undefined
    dialog.classList.remove('comparison')
  }
  if (endThread) {
    endThread()
    endThread=undefined
    if (restore && location.hash.startsWith('#t1/')) address(threadOrigin,true)
    threadOrigin=''
  }
  cancelSkySearch()
  dialog.close()
  if(restore && online() && !el('workspace').hidden && new URLSearchParams(location.search).has('reception'))
    writeURL(readingURL(reader),true)
  if(restore && location.hash.startsWith('#w1/'))address('',true)
  if (restore && opener) {
    const target=drawer.contains(destinations) && destinations.contains(opener)?button('menu'):opener
    if(target.isConnected && target.getClientRects().length)target.focus({preventScroll:true})
    else if(!button('skyFind').hidden)button('skyFind').focus({preventScroll:true})
  }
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

button('cosmos').onclick = () => skyHome(true)

button('refs').onclick = () => {
  showPanel('refs', 'References')
  evidence(panel)
  if(online() && released()){
    const host=document.createElement('div')
    const check=option('Find this passage in the Liturgical Year',async()=>{
      check.disabled=true
      check.textContent='Checking published readings…'
      try{
        const data=await early()
        if(!host.isConnected)return
        const same=reader.edition.source.id===data.edition && reader.edition.source.snapshot===data.snapshot
        const matches=same?serviceMatches(data,reader.place,hash=>resolve(reader.editions,hash)):[]
        host.textContent=!same?'Calendar lookup requires the published WEB British edition.':
          matches.length?'Published readings overlapping this selection':'No overlapping reading in the published selection.'
        for(const target of matches)host.append(option(target.label,()=>{
          showPanel('refs','Liturgical Year')
          review(panel,{calendar:target.calendar,selected:target.selected})
        }))
        host.tabIndex=-1
        host.focus()
      }catch{
        check.disabled=false
        check.textContent='Calendar unavailable · Retry'
      }
    })
    host.append(check)
    panel.prepend(host)
  }
  if (online() && historyPanel.available()) panel.prepend(option('History · read the Fathers',()=>{
    closePanel(false)
    showHistory(reader)
  }))
  if (online() && sources.available()) {
    const browse=option(sources.published?'Fathers and Tradition':'Fathers and Tradition · local index',()=>{
      closePanel(false)
      sourceIndex(button('refs'),reader)
    })
    panel.prepend(browse)
  }
  if(online() && historyPanel.published)concordance(panel,reader)
}
quiet.addEventListener('close',()=>{
  if(online() && !el('workspace').hidden && new URLSearchParams(location.search).has('quiet'))
    writeURL(readingURL(reader),true)
})
button('lectio').onclick=()=>{
  const link=el<HTMLAnchorElement>('quietLink')
  link.hidden=!online()
  if(online()){
    const url=readingURL(reader)
    url.searchParams.set('quiet','1')
    link.href=url.href
  }
  lectio(reader,evidence)
}

function evidence(panel:HTMLElement) {
  const related=parallels()
  renderReferences(reader, panel, p=>{
    if (quiet.open) { quiet.close(); jump(p) }
    else follow(p)
  }, online(), !!related.length)
  for(const group of related) {
    const origin=group.find(row=>row[0]===reader.edition.source.id)!
    const heading=document.createElement('h3')
    heading.textContent=origin[2]+' · same invocation'
    panel.append(heading)
    for(const [source,id,label,evidence] of group) {
      const i=scripture.listings.findIndex(item=>item.source.id===source)
      const item=scripture.listings[i]!
      if (source!==origin[0]) panel.append(option(item.title+' · '+label,()=>{
        if (quiet.open) quiet.close()
        else closePanel(false)
        openEdition(i,['#v1',source,item.source.snapshot,'v',id].join('/'))
      }))
      const citation=document.createElement('a')
      citation.textContent=item.title+' · '+label+' ↗'
      citation.href=evidence.split(' ')[0]!
      citation.target='_blank'
      citation.rel='noreferrer'
      citation.className='citation'
      panel.append(citation)
    }
    panel.append(correction({id:'parallel/'+origin[1],revision:reader.edition.source.snapshot,
      claim:group.map(row=>row[0]+' '+row[2]).join(' ↔ ')}))
  }
  if (online() && guide) {
    const searches=guide.layers.searches
    const records=catalogue()
    const linked=connectionsFor(reader,records)
    // Only follow explicit same-invocation alignments into the pinned edition.
    // Keep liturgical context distinct from a direct link to the current text.
    for(const item of scripture.listings) {
      if(item.source.id===reader.edition.source.id)continue
      const ids=new Set(related.flat().filter(([source])=>source===item.source.id).map(row=>row[1]))
      if(!ids.size)continue
      const prefix=['#v1',item.source.id,item.source.snapshot,''].join('/')
      const offices=records.filter(c=>c.kind==='worship' && !linked.includes(c) &&
        c.passages.some(([,hash,segments])=>hash.startsWith(prefix) && segments.some(id=>ids.has(id))))
      if(offices.length)showConnections(offices,'In worship via '+item.title)
    }
    if(linked.length)showConnections(linked,'Reviewed connections')
    function showConnections(items:typeof linked,heading:string) {
      const section=document.createElement('div')
      section.className='sourceRow'
      section.textContent=heading+' · '
      for (const item of items) {
        if(panel.id==='quietRefs'){
          const line=document.createElement('p')
          line.className='printedConnection'
          line.textContent=item.title+' — '+item.citation
          section.append(line)
        }
        section.append(option(item.title,()=>{
          if (quiet.open) quiet.close()
          if (dialog.open) closePanel(false)
          skyHome()
          syncSky?.showTopic?.(item.id)
        }))
      }
      const figures=new Set(items.map(c=>c.figure).filter(Boolean))
      for (const [id,,name] of searches) {
        if (figures.has(id)) section.append(option('Figure · '+name,()=>{
          if (quiet.open) quiet.close()
          if (dialog.open) closePanel(false)
          skyHome()
          syncSky?.showTopic(id)
        }))
      }
      panel.prepend(section)
    }
    const matches=reverseTopics(guide,reader)
    if (matches.length) {
      const section=document.createElement('div')
      section.className='sourceRow'
      section.textContent='Text matches in the constellation · '
      for (const [id,,label] of matches) section.append(option(label,()=>{
        if (quiet.open) quiet.close()
        if (dialog.open) closePanel(false)
        skyHome()
        syncSky?.showTopic?.(id)
      }))
      panel.append(section)
    }
    panel.append(trails(guide,openGuide,reader))
  }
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
    ? 'Bookmarks, text size and your last place stay in this browser.'
    : 'Browser storage is unavailable. Changes last for this session only.'
  panel.append(message)
  const clearRecent=option('Clear reading history',async()=>{
    clearRecent.disabled=true
    await shelf.clearRecent()
    button('continue').hidden=true
    document.getElementById('pickUp')?.setAttribute('hidden','')
    recentLabel.textContent='Recently read · 0'
    recentSection.replaceChildren(recentLabel)
    if(!shelf.persistent)message.textContent='Device storage unavailable. Changes last for this session only.'
    state.textContent=shelf.persistent?'Reading history cleared. Notes and bookmarks kept.':'Session history cleared. Could not verify deletion on this device. Reload and try again.'
    note.focus()
  })
  clearRecent.disabled=!shelf.last && !shelf.recent.length
  panel.append(clearRecent)
  let recentSection:HTMLElement,recentLabel:HTMLElement
  const current=fragment(reader)
  const note=document.createElement('textarea')
  note.rows=4
  note.value=shelf.notes.get(current)??''
  note.placeholder='Private note on this passage'
  note.setAttribute('aria-label',note.placeholder)
  const state=document.createElement('p')
  state.setAttribute('role','status')
  panel.append(note,option('Save note',async()=>{
    await shelf.annotate(current,note.value)
    bookmarks()
    const msg=panel.querySelector('[role=status]')!
    msg.textContent=shelf.persistent?(note.value.trim()?'Note saved on this device.':'Note removed.'):'Session only. Browser storage unavailable.'
  }),state)
  for (const [name,keys] of [['Notes',[...shelf.notes.keys()]],['Recently read',shelf.recent]] as const) {
    const section=document.createElement('details')
    const label=document.createElement('summary')
    if(keys===shelf.recent){recentSection=section;recentLabel=label}
    label.textContent=name+' · '+keys.length
    section.append(label)
    for (const key of keys) {
      const p=resolve(reader.editions,key)
      const title=p?reference(reader.editions,p)+' · '+reader.editions[p.edition]!.title:'Edition unavailable'
      const entry=option(title,()=>{if(p) follow(p)})
      entry.disabled=!p
      section.append(entry)
      if (name==='Notes') {
        const text=document.createElement('p')
        text.textContent=shelf.notes.get(key)??''
        section.append(text)
      }
    }
    panel.append(section)
  }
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
  if (!visible) panel.append('No bookmarks for these readings yet.')
  const settings = document.createElement('div')
  settings.className = 'destinations'
  const size = option(shelf.large ? 'Standard text' : 'Larger text', async () => {
    await shelf.resize(!shelf.large)
    document.body.classList.toggle('large', shelf.large)
    size.textContent = shelf.large ? 'Standard text' : 'Larger text'
  })
  settings.append(size, option('Clear local data', async () => {
    if (!confirm('Clear all Empyreum notes, recent readings, bookmarks, saved connections, text size and last place in this browser?')) return
    await shelf.clear()
    document.getElementById("pickUp")?.setAttribute("hidden","")
    button("continue").hidden=true
    document.body.classList.remove('large')
    tools()
    bookmarks()
    button('dismiss').focus()
  }))
  panel.append(settings)
  backup(panel,shelf,()=>{
    tools()
    closePanel(false)
    button('saved').click()
  })
}
button('saved').onclick = () => {
  const show = (missing = false) => {
    showPanel('saved', 'Bookmarks')
    bookmarks()
    if (missing) panel.append('Some editions could not be loaded. Try again when online.')
  }
  if (!online()) return show()
  const marked = new Set([...shelf.marks,...shelf.recent,...shelf.notes.keys()].map(key => scripture.match(key)).filter(i => i >= 0))
  void loading('Opening bookmarks…', async signal => {
    const results = await Promise.allSettled([...marked].map(i => scripture.index(i, signal)))
    return results.some(r => r.status === 'rejected')
  }, show)
}

// Construct links from published identifiers and known controls only. Never
// propagate a search, a private file, a trail or arbitrary incoming parameters.
function readingURL(r:Reader,base=location.href) {
  const url=new URL(base)
  url.search=''
  url.hash=fragment(r)
  if(r.editions!==scripture.editions)return url
  const origin=review.origin()
  if(origin?.hash===url.hash)url.searchParams.set('fromService',origin.key)
  if(el('atlas').classList.contains('empyrean'))url.searchParams.set('view','empyrean')
  if(!select('cluster').hidden && select('cluster').selectedIndex>0 && syncSky?.selection())
    url.searchParams.set('cluster',select('cluster').value)
  if(!select('arrange').hidden && select('arrange').selectedIndex>0 && syncSky?.selection())
    url.searchParams.set('axis',select('arrange').value)
  if(select('direction').selectedIndex>0)url.searchParams.set('direction',select('direction').value)
  if(select('ringProfile').selectedIndex>0)url.searchParams.set('profile',select('ringProfile').value)
  return url
}

function writeURL(url:URL,replace:boolean){
  if(url.href===location.href)return
  try {
    if(replace)history.replaceState(null,'',url)
    else history.pushState(null,'',url)
  } catch { feedback('Unable to update the address. You can still copy a link.') }
}
function mapAddress(r:Reader,links?:boolean) {
  if(dialog.open || !el('workspace').hidden || !el('welcome').hidden || r.editions!==scripture.editions)return
  if(links===undefined && whole?.active())return
  const url=readingURL(r)
  url.searchParams.set('map','1')
  if(links!==undefined){
    url.searchParams.set('view','all')
    if(links)url.searchParams.set('threads','1')
  }else url.searchParams.set('scale',String(select('level').selectedIndex))
  writeURL(url,true)
}
function skySelection(){
  const field=whole?.selection()
  return field?new Reader(scripture.editions,field):syncSky?.selection()
}
function refreshMapAddress(){
  const r=skySelection()
  if(r)mapAddress(r,whole?.active()?button('threadsToggle').getAttribute('aria-pressed')==='true':undefined)
}

button('startHere').hidden=button('shareSky').hidden=!scripture.listings.length
const invitation=button('firstVisit')
if(scripture.listings.length && !location.search && !location.hash){
  invitation.hidden=false
  try{invitation.hidden=localStorage.getItem('empyreum.guideSeen')==='1'}catch{/* optional preference */}
  const retire=()=>{invitation.hidden=true}
  for(const id of ['layouts','firmament','dock']){
    el(id).addEventListener('click',retire,{once:true})
    el(id).addEventListener('keydown',retire,{once:true})
  }
}
invitation.onclick=button('startHere').onclick=event=>{
  try{localStorage.setItem('empyreum.guideSeen','1')}catch{/* private browsing */}
  showPanel(event.currentTarget===invitation?'firstVisit':'startHere','Start here')
  startHere(panel)
}
button('sharePassage').onclick=()=>{
  if(!online())return
  showPanel('sharePassage','Share passage')
  const entry=scripture.listings[reader.place.edition]!
  const verse=reader.place.end===undefined && reader.selected?.kind==='text'?reader.selected.text:undefined
  share(panel,{url:readingURL(reader,readerURL),title:reference(reader.editions,reader.place),
    credit:entry.title+' · '+entry.source.credit+' · '+entry.terms,verse})
}
button('shareSky').onclick=()=>{
  const galaxy=whole?.active()
  const r=skySelection()
  showPanel('shareSky','Share map')
  if(r && r.editions!==scripture.editions){
    panel.append('Private maps stay on this device. Open a published edition to share a map.')
    return
  }
  const layer=select('layer').value
  const stars=select('stars')
  const sky=el<HTMLCanvasElement>(galaxy?'verseCanvas':'space')
  const rings=el('atlas').classList.contains('empyrean')
  let url=new URL(readerURL)
  let title=galaxy?'Scripture Galaxy':rings?'Christ in the Scriptures':'The books of the Bible'
  let credit='Empyreum · Scripture and Tradition'
  if(!galaxy && layer!=='scripture'){
    if(!stars.value){panel.append('Choose a star to share first.');return}
    url=topicURL(layer,stars.value,el<HTMLInputElement>('starFilter').value)
    title=stars.selectedOptions[0]!.text
    if(layer==='citations')credit+=' · SermonIndex'
  }else if(r){
    url=readingURL(r,readerURL)
    url.searchParams.set('map','1')
    if(!galaxy)url.searchParams.set('scale',String(select('level').selectedIndex))
    title=reference(r.editions,r.place)+' · '+(galaxy?'Scripture Galaxy':rings?'Book rings':'Star map')
    credit=r.edition.source.credit
  }else if(!galaxy){
    const entry=scripture.listings[0]!
    const selected=entry.contents.find(([code])=>stars.value===entry.source.id+'/'+code)
    if(selected){
      url.searchParams.set('book',selected[0])
      title+=' · '+selected[1]
      credit=entry.source.credit
    }
    if(rings && select('ringProfile').selectedIndex>0)url.searchParams.set('profile',select('ringProfile').value)
  }
  if(galaxy){
    url.searchParams.set('view','all')
    if(button('threadsToggle').getAttribute('aria-pressed')==='true')url.searchParams.set('threads','1')
  }else if(rings)url.searchParams.set('view','empyrean')
  if(net)credit+=' · '+net.source.credit
  // Repaint WebGL synchronously before copying its transient drawing buffer.
  if(!galaxy)syncSky?.paint()
  share(panel,{url,title,credit,embed:true,sky:sky.hidden || !sky.clientWidth?undefined:sky})
}

button('copy').onclick = async () => {
  const url=readingURL(reader,readerURL)
  const hint = online() || offlineCopy() ? 'Opens the passage on Empyreum.'
    : reader.edition.source.snapshot === sample.source.snapshot ? 'Opens the sample.'
    : 'Private readings may require the same file.'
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
  const url=new URL(location.href)
  if(hash.startsWith('#t1/')){
    url.searchParams.delete('q')
    url.searchParams.delete('quiet')
    url.searchParams.delete('reception')
  }
  if(hash.startsWith('#t1/') && scripture.match(threadOrigin)>=0)
    url.searchParams.set('returnTo',threadOrigin)
  else url.searchParams.delete('returnTo')
  url.hash=hash
  const dest=url.href
  try {
    if (replace) history.replaceState(null, '', dest)
    else history.pushState(null, '', dest)
  } catch {
    feedback('This browser could not update the address. You can still copy a link.')
  }
}

function remember(replace = false) {
  const key = fragment(reader)
  if(inspection && workspace.classList.contains('docked') && !workspace.hidden)replace=true
  if(online()){
    if(!replace || location.hash!==key)writeURL(readingURL(reader),replace)
  }else address(key,replace)
  void shelf.remember(key,online() && el('atlas').classList.contains('empyrean'))
}

function welcome(show=false) {
  clearInspection()
  el('workspace').hidden = true
  libraryVisible(show || !syncSky || !!location.hash)
  button('resume').hidden = !reader
  button('continue').hidden = !!reader || !!location.hash || scripture.match(shelf.last) < 0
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

function open(raw: string, explicitSample = false, attachedCopy = false) {
  const next = new Reader(openLibrary(raw))
  clearInspection()
  if (attachedCopy) offlineReader = next
  const pending = explicitSample ? '' : location.hash
  const place = resolve(next.editions, pending || shelf.last)
  reader = next
  if (pending && !place) {
    syncSky?.(reader)
    welcome()
    status.textContent = 'This link does not match the selected file. Choose another file or start without the link.'
    button('resume').hidden = true
    return
  }
  enter(place, !!pending)
}

function openEdition(index: number, hash = '', fromHistory = false, target?: Place, anchor='') {
  const active = online() ? reader : null
  void loading('Opening ' + scripture.listings[index]!.title + '…', async signal => {
    await scripture.index(index, signal)
    const selected = hash ? resolve(scripture.editions, hash) : null
    if (hash && !selected) return null
    const place = target ?? selected ?? active?.placeFor(index) ?? { edition: index, book: 0, chapter: 0, verse: null }
    await scripture.read(place, signal)
    return place
  }, place => {
    if (!place) {
      welcome()
      status.textContent = 'This passage link is unavailable in the published edition. Choose a Bible or open the original file.'
      return
    }
    clearInspection()
    reader = active ?? new Reader(scripture.editions, place)
    if(!fromHistory)return enter(place,false)
    const params=new URLSearchParams(location.search)
    const route=location.hash
    const threadRoute=route.startsWith('#t1/')
    const key=params.get('fromService')
    function present(){
      if(location.hash!==route || !online())return
      for(const [id,name] of [['direction','direction'],['ringProfile','profile']] as const){
        const ctrl=select(id)
        ctrl.selectedIndex=Math.max(0,Array.from(ctrl.options).findIndex(o=>o.value===params.get(name)))
      }
      whole?.exit()
      syncSky?.layout(params.get('view')==='empyrean')
      syncSky?.filters(params.get('cluster')??'',params.get('axis')??'')
      enter(place, true)
      if(anchor && !reader.selected){
        const i=reader.chapter.verses.findIndex(v=>v.id===anchor)
        const row=passages.children[i]
        if(row instanceof HTMLElement){readingAnchor=row;focus(row)}
      }
      if(threadRoute){
        const url=readingURL(reader)
        if(params.get('map')==='1' && syncSky){
          el('workspace').hidden=true
          libraryVisible(false)
          url.searchParams.set('map','1')
          if(params.get('view')==='all' && whole){
            url.searchParams.set('view','all')
            if(params.get('threads')==='1')url.searchParams.set('threads','1')
            void whole.show(index,reader.place,params.get('threads')==='1')
          }else syncSky(reader,true)
        }
        url.hash=route
        url.searchParams.set('returnTo',hash)
        writeURL(url,true)
        traceThread(route)
      }else if(params.get('map')==='1' && syncSky){
        libraryVisible(false)
        el('workspace').hidden=true
        if(params.get('view')==='all' && whole)void whole.show(index,reader.place,params.get('threads')==='1')
        else {
          syncSky(reader,true)
          const scale=params.get('scale')
          if(scale && /^[012]$/.test(scale)){
            select('level').selectedIndex=Number(scale)
            select('level').dispatchEvent(new Event('change'))
          }
          refreshMapAddress()
        }
      }else if(params.has('reception')){
        if(historyPanel.published)showHistory(reader,params.get('writing'))
        else feedback('History is unavailable. The reading remains open.')
      }else if(params.has('quiet'))button('lectio').click()
    }
    if(key && released())void early().then(data=>{
      if(location.hash!==route)return
      if(!review.remember(data,key,hash))feedback('The service does not list this reading. Showing Scripture only.')
      present()
    }).catch(()=>{feedback('Calendar unavailable. Showing Scripture only.');present()})
    else present()
  })
}

function library() {
  if (!scripture.listings.length) return
  el('offlineNav').hidden=false
  button('skyFind').hidden=false
  el('online').hidden = false
  el('reader').textContent = 'Choose a Bible'
  const pickUp=option('Resume last reading',()=>{
    const index=scripture.match(shelf.last)
    if(index<0)return
    const url=new URL(location.href)
    url.search=shelf.empyrean?'?view=empyrean':''
    url.hash=shelf.last
    writeURL(url,false)
    openEdition(index,shelf.last,true,undefined,shelf.anchor)
  })
  pickUp.id='pickUp'
  pickUp.hidden=!!location.hash || !!location.search || scripture.match(shelf.last)<0
  button('readBible').before(pickUp)
  if(!pickUp.hidden){
    invitation.hidden=false
    invitation.removeAttribute('aria-haspopup')
    invitation.textContent='Resume last reading →'
    invitation.onclick=()=>{invitation.hidden=true;pickUp.click()}
  }
  button('continue').onclick = () => openEdition(scripture.match(shelf.last), shelf.last)
  scripture.listings.forEach((item, i) => {
    const b = option(item.title, () => openEdition(i))
    const subtitle = document.createElement('small')
    subtitle.textContent = item.count + ' books'
    b.append(subtitle)
    el('editions').append(b)
    const download = document.createElement('a')
    download.href = directory(item) + 'read.html'
    download.download = 'Empyreum-' + item.source.id.slice(8) + '.html'
    download.textContent = item.title + ' · ' + (item.bytes / 1000000).toFixed(1) + ' MB'
    el('downloads').append(download)
  })
}

function restore() {
  // A restored passage must never sit behind the map returned to by Back.
  document.querySelector<HTMLDialogElement>('#living[open]')?.close()
  leaveChain()
  if (quiet.open) quiet.close()
  idle()
  if (dialog.open) closePanel(false)
  if(inspection?.url.href===location.href)return returnToSky()
  clearInspection()
  if(whole?.restorePreview())return
  const hub=history.state?.hub
  if(hub&&!location.hash&&syncSky){
    workspace.hidden=true
    libraryVisible(false)
    whole?.exit()
    syncSky.restoreHub(hub.id,hub.rings,hub.figure,hub.camera)
    return
  }
  if(location.hash.startsWith('#w1/')){
    const target=writingTarget(location.hash)
    el('workspace').hidden=true
    libraryVisible(true)
    status.textContent=''
    showPanel('openHistory','History')
    if(target && historyPanel.published)historyPanel.show(panel,undefined,target.id,target.line)
    else panel.textContent='This writing link is unavailable in this release.'
    return
  }
  if (threads && location.hash.startsWith('#t1/')) {
    el('workspace').hidden=true
    libraryVisible(false)
    const back=new URLSearchParams(location.search).get('returnTo')??''
    const index=scripture.match(back)
    if(index>=0)return openEdition(index,back,true)
    return traceThread(location.hash)
  }
  const index = scripture.match(location.hash)
  if (index >= 0 && (online() || !reader || !resolve(reader.editions, location.hash))) {
    welcome()
    return openEdition(index, location.hash, true)
  }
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
  if (syncSky) return skyHome(false,true)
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
  const saved=pairReturn
  pairReturn=undefined
  if(reader.previous)jump(reader.previous,undefined,saved && saved.place===reader.place?()=>{
    if(fragment(reader)===saved.key)openPairs(saved)
  }:undefined)
}
async function destination(r:Reader,index:number,signal:AbortSignal){
  await scripture.index(index,signal)
  signal.throwIfAborted()
  return parallelPlace(r,scripture,index,guide,net,routes)
}

select('edition').onchange = () => {
  const index=select('edition').selectedIndex
  if(!online())return jump(reader.placeFor(index),'edition')
  const origin=reader, place=reader.place
  resetChoices()
  el('editionGap').hidden=true
  void loading('Checking passage numbering…',signal=>destination(origin,index,signal),target=>{
    if(origin!==reader || place!==reader.place)return
    if(target)return jump(target,'edition')
    const gap=el('editionGap'), fallback=reader.placeFor(index)
    const name=scripture.editions[index]!.title
    const label=reference(reader.editions,fallback)
    const open=option('Open '+name+' at '+label,()=>jump(fallback,'edition'))
    gap.replaceChildren('No verified route for this whole selection. Your passage is still open. ',open,
      option('Stay here',()=>{gap.hidden=true;select('edition').focus()}))
    gap.hidden=false
    open.focus()
  },workspace.classList.contains('docked'))
}
select('book').onchange = () => {
  jump({ ...reader.place, end: undefined, book: select('book').selectedIndex, chapter: 0, verse: null }, 'book')
}
select('chapter').onchange = () => {
  jump({ ...reader.place, end: undefined, chapter: select('chapter').selectedIndex, verse: null }, 'chapter')
}
select('verse').onchange = () => {
  const index = select('verse').selectedIndex
  jump({ ...reader.place, end: undefined, verse: index ? index - 1 : null })
}

function more() {
  const list = el('hits')
  const offset = list.childElementCount
  for (const hit of hits.slice(offset, offset + 25)) {
    const row = document.createElement('button')
    const label = document.createElement('strong')
    label.textContent = hit.label
    row.append(label, hit.excerpt || 'Open passage')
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
function invalidateResults(){
  if(el('results').hidden)return
  reader.clearFilter()
  hits=[]
  el('hits').replaceChildren()
  el('results').hidden=true
  el('reading').hidden=false
}
query.oninput=invalidateResults
select('area').onchange=select('match').onchange=invalidateResults
el('find').onsubmit = event => {
  event.preventDefault()
  if (!query.value.trim()) return closeSearch()
  const input = query.value
  if (!online()) return results(reader.search(input),[],reader.addressDiagnostic(input))
  const all=select('area').selectedIndex===1
  const ids=all?scripture.listings.map((_,i)=>i):[reader.place.edition]
  void loading('Searching Scripture…', async signal => {
    const response=await search(scripture,ids,input,select('match').selectedIndex===1,signal)
    if (response.missing.length===ids.length) throw Error()
    return response
  }, ({hits,missing,diagnostic})=>results(hits,missing,diagnostic))
}

let skyJob:AbortController|undefined
function cancelSkySearch() {
  skyJob?.abort()
  skyJob=undefined
}

type ReturnPoint={query:string,scope:number,edition:number,match:number,index:number,scroll:number}
let lastResult:ReturnPoint|undefined
button('returnSearch').onclick=()=>{if(lastResult) openSearch(lastResult)}
button('skyFind').onclick=()=>openSearch()
function openSearch(restore?:ReturnPoint){
  showPanel(restore?'returnSearch':'skyFind','Find a passage or topic')
  const form=document.createElement('form')
  const input=document.createElement('input')
  input.type='search'
  input.maxLength=150
  input.required=true
  form.className='universalSearch'
  input.placeholder='John 1:1 or mercy'
  input.setAttribute('aria-label','Bible reference, name, title or phrase')
  const submit=document.createElement('button')
  submit.textContent='Find'
  form.append(input,submit)
  const match=select('match').cloneNode(true) as HTMLSelectElement
  match.removeAttribute('id')
  const state=document.createElement('p')
  state.setAttribute('role','status')
  const rows=document.createElement('div')
  rows.className='skyResults'
  const ids=scripture.listings.map((_,i)=>i)
  const area=document.createElement('select')
  area.setAttribute('aria-label','Search editions')
  area.append(new Option('All English editions'),...scripture.listings.map(e=>new Option(e.title)))
  const related=document.createElement('div')
  related.className='skyResults'
  const choose=document.createElement('select')
  choose.setAttribute('aria-label','Collections')
  for(const label of ['All collections','Scripture','Cosmos','Calendar','Writings','Citations and documents','Original languages','Living Catena','Full text of writings','Printed references'])
    choose.add(new Option(label))
  const enabled=[true,true,!!guide,released(),!!historyPanel.sky,!!sources.sky,!!document.querySelector('meta[name="word-release"]'),!!historyPanel.sky && catenaAvailable(),!!historyPanel.sky,!!historyPanel.sky && hasIndex() && printedAvailable()]
  for(const [i,item] of Array.from(choose.options).entries()) item.disabled=item.hidden=!enabled[i]
  related.setAttribute('aria-live','polite')
  related.setAttribute('aria-relevant','additions')
  const entries=guide?topics(guide,scripture):[]
  const hints=document.createElement('datalist')
  hints.id='discovery-hints'
  input.autocomplete='off'
  for(const t of entries) hints.append(new Option(t.label,t.label))
  const help=document.createElement('details')
  help.className='queryHelp'
  const head=document.createElement('summary')
  head.textContent='Search help and examples'
  help.append(head)
  for(const sample of ['in:catena Cyril coal','in:catena "Isaiah 6:6" AND Gregory','author:Augustine "Word was made flesh"','in:text work:"On Matthew" before:400 baptism','in:text bread AND wine -water','in:catena resurrection OR ascension','lang:grc lemma:λόγος','lang:he בראשית','lang:he lemma:7225','lang:la Verbum','in:printed Romans 7:17']){
    help.append(option(sample,()=>{choose.selectedIndex=0;choose.dispatchEvent(new Event('change'));input.value=sample;help.open=false;form.requestSubmit();input.focus()}))
  }
  const tips=document.createElement('p')
  tips.textContent='Choose an example to run it. Catena and full text support AND, OR, -exclusions and quoted phrases. AND binds first. Exclusions apply to all alternatives. Filter catalogue labels with author: or work:. Use before: and after: for complete dated ranges. In word search use exact:, relaxed:, lemma: or Latin classical: for one token. Hebrew lemmas use OSHB identifiers, including quoted suffixes such as lemma:"1254 a".'
  help.append(tips)
  const status=document.createElement('p')
  status.role='status'
  const filters=document.createElement('details')
  filters.className='refine'
  const summaryLabel=document.createElement('summary')
  summaryLabel.textContent='Refine search'
  filters.append(summaryLabel,area,match,help)
  const examples=document.createElement('div')
  examples.className='sampleQueries'
  for (const term of ['John 1:1','Psalm 23','St Mary','St Augustine']){
    examples.append(option(term,()=>{input.value=nameQuery(term);form.requestSubmit()}))
  }
  panel.append(form,hints,choose,filters,examples,status,state,rows,related)
  choose.onchange=()=>{
    clear()
    area.hidden=match.hidden=choose.selectedIndex>1
  }
  if (document.querySelector('meta[name="word-release"]')) {
    const native=document.createElement('a')
    native.href='?words'
    native.textContent='Hebrew, Greek and Latin · word and lemma search'
    filters.append(native)
  }
  function clear() {
    cancelSkySearch()
    area.hidden=match.hidden=choose.selectedIndex>1
    examples.hidden=false
    state.textContent=''
    status.textContent=''
    rows.replaceChildren()
    related.replaceChildren()
  }
  input.oninput=area.onchange=match.onchange=clear
  form.onsubmit=async e=>{
    e.preventDefault()
    const resume=restore
    restore=undefined
    clear()
    if (!input.value.trim()) return
    skyJob=new AbortController()
    const {signal}=skyJob
    let plan
    try{plan=parseQuery(input.value,choose.selectedIndex)}
    catch(error){status.textContent=(error as Error).message;return}
    examples.hidden=true
    filters.open=false
    const target=plan.scope
    area.hidden=match.hidden=target!==0&&target!==1
    if(target>0&&!enabled[target]){status.textContent='This collection is unavailable in this release.';return}
    const text=plan.text
    const direct=/\d+:\d+|\s\d+$/.test(text)
    if(!target && !direct)panel.append(related,state,rows)
    else panel.append(state,rows,related)
    const term=text.toLowerCase()
    const include=(n:number)=>!target||target===n||(target===-1&&(n===7||n===8))
    if(target===-1)status.textContent='Filters applied to the Catena and full text of writings. '
    else if(target!==choose.selectedIndex)status.textContent='Collection · '+choose.options[target]!.text+'. '
    if(plan.before||plan.after)status.append('Only dated series wholly within the requested years qualify. Undated and overlapping ranges are excluded.')
    if(historyPanel.sky){
      if(target===9 && hasIndex())void printedSearch(related,patristicIndex,text,signal)
      if(include(7))void catenaSearch(related,plan,historyPanel.sky.directory,signal,target===7,scripture)
      if(include(8)||target===4)offerFullText(related,plan,historyPanel.sky.directory,signal)
    }
    if(include(2)&&figureAccess&&!direct){
      const cards=document.createElement('div')
      cards.className='figurePins'
      pins(cards,text,p=>{closePanel(false);skyHome();cosmos?.person(p)},q=>{closePanel(false);cosmos?.directoryView(q)})
      if(cards.childElementCount)related.prepend(cards)
    }
    const matches=discoveryQuery(nameQuery(term))
    if(include(2)){
      const found=entries.filter(t=>matches([t.label,t.connection?.category??'',t.connection?.group??'',
        t.connection?.claim??'',t.connection?.citation??''],t.connection?t.refs.map(r=>r.label):[]))
      group(related,'Cosmos').page(found.sort((a,b)=>titleRank(text,b.label)-titleRank(text,a.label)),t=>option((t.connection?.group??t.layer)+' · '+t.label,()=>{
        closePanel(false);skyHome();const p=people.get(t.id);if(p&&figureAccess)cosmos?.person(p);else syncSky?.showTopic?.(t.id)
      }))
      if(target) state.textContent=found.length+' matching stars'
    }
    if(include(6)&&enabled[6] && (target===6||/[\p{Script=Greek}\p{Script=Hebrew}]/u.test(text)) && (plan.mode==='lemma'||!/\s/.test(text)))
      void nativeResults(related,plan,signal)
    if(include(3) && released()){
      const dates=group(related,'Services')
      void early().then(data=>{
        if(signal.aborted)return
        let n=0
        data.calendar.forEach((c,i)=>c.services.forEach((s,j)=>{
          if(matches([s.feast,s.name,s.date,c.rite,c.jurisdiction],s.passages.flatMap(p=>p.links.map(l=>l.label)))){
            n++
            dates.add(option(c.rite+' · '+s.feast+' · '+s.name,()=>{
              showPanel('skyFind','Liturgical Year')
              review(panel,{calendar:i,selected:j})
            }))
          }
        }))
        if(target)state.textContent=n+' matching services'
      }).catch(()=>{if(!signal.aborted)dates.add('Calendar unavailable.')})
    }
    if(include(4) && historyPanel.sky){
      const writings=group(related,'Writings · titles and opening verses')
      void historyPanel.sky.directory(signal).then(data=>{
        if(signal.aborted)return
        const found=data.units.filter(u=>matches([u.title,u.credit,data.periods[u.period]!.name],[u.ref?.label.replace(/^\S+/,code=>data.books[code]??code)??'',u.ref?.label??'']))
        writings.page(found.sort((a,b)=>titleRank(text,b.title)-titleRank(text,a.title)),u=>option(data.periods[u.period]!.name+' · '+u.title,()=>{
          showPanel('skyFind','History')
          historyPanel.show(panel,undefined,writingId(u))
        }))
        if(target)state.textContent=found.length+' matching writings'
      }).catch(()=>{if(!signal.aborted)writings.add('Writings unavailable.')})
    }
    const access=sources.sky
    if(include(5) && access && sources.published){
      const holder=document.createElement('div')
      related.append(holder)
      const load=()=>{
        holder.replaceChildren('Searching the index…')
        void access.load(signal).then(data=>{
          if(signal.aborted)return
          holder.replaceChildren()
          witnesses(holder,data,text,openGuide)
          if(!holder.querySelector('article'))holder.append('No matching documents or index entries.')
        }).catch(()=>{if(!signal.aborted)holder.replaceChildren('Index unavailable.')})
      }
      if(target)load()
      else holder.append(option('Include citations and documents',load))
    }
    if(!include(1))return
    state.textContent='Searching Scripture…'
    const scope=area.selectedIndex?[area.selectedIndex-1]:ids
    try {
      const {hits,missing,diagnostic}=await search(scripture,scope,text,match.selectedIndex===1,signal)
      if (signal.aborted) return
      if(!hits.length && !missing.length){
        status.append(diagnostic??'No Scripture matches. Check the spelling or try fewer words.')
        state.textContent=''
      }else state.textContent='Scripture · '+summary(hits,missing)
      if(direct&&hits.length>1){
        const web=historyPanel.sky && document.getElementById('semantic-links')?semanticEdition:''
        const score=(h:Hit)=>Number(scripture.listings[h.place.edition]?.source.id===web)
        hits.sort((a,b)=>score(b)-score(a))
      }
      let index=0
      function next() {
        for (const hit of hits.slice(index, index===0 && resume ? Math.max(25,resume.index+1) : index+25)) {
          const row=option('',()=>{
            lastResult={query:input.value,scope:choose.selectedIndex,edition:area.selectedIndex,match:match.selectedIndex,index:hits.indexOf(hit),scroll:dialog.scrollTop}
            button('returnSearch').hidden=false
            closePanel(false)
            openEdition(hit.place.edition,'',false,hit.place)
          })
          const label=document.createElement('strong')
          label.textContent=hit.label
          const excerpt=document.createElement('span')
          excerpt.textContent=hit.excerpt
          row.append(label,excerpt)
          if(direct && scripture.listings[hit.place.edition]?.source.id===semanticEdition && historyPanel.sky){
            const cue=document.createElement('small')
            cue.textContent='✦ Check for readings from the Fathers'
            row.append(cue)
          }
          rows.append(row)
          index++
        }
        if (index<hits.length) {
          const more=option('More results',()=>{more.remove();next()})
          rows.append(more)
        }
      }
      next()
      if(resume && document.activeElement===input){
        dialog.scrollTop=resume.scroll
        const row=rows.children[resume.index] as HTMLElement|undefined
        row?.focus({preventScroll:true})
        row?.scrollIntoView({block:'nearest'})
      }
    } catch { if (!signal.aborted) state.textContent='Search unavailable. Please try again.' }
  }
  input.focus()
  if(restore){
    input.value=restore.query
    choose.selectedIndex=restore.scope
    area.selectedIndex=restore.edition
    match.selectedIndex=restore.match
    form.requestSubmit()
  }
}
function summary(found:Hit[], missing:string[]) {
  const count=found.length+' '+(found.length===1?'result':'results')
  if (missing.length) return 'Incomplete search · '+count+'. Unavailable: '+missing.join(', ')
  return found.length?count:'No matches'
}

function results(found: Hit[], missing:string[]=[], diagnostic?:string) {
  hits = found
  el('results').hidden = false
  el('reading').hidden = true
  el('hits').replaceChildren()
  el('count').textContent = diagnostic??summary(found,missing)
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
  const pin=document.querySelector<HTMLMetaElement>('meta[name="word-release"]')?.content
  if (pin) {
    document.querySelectorAll<HTMLElement>('.wordLink').forEach(a=>a.hidden=false)
    if (new URLSearchParams(location.search).has('words')) return openWords(pin)
  }
  file.disabled = button('sample').disabled = true
  await shelf.init()
  library()
  document.body.classList.toggle('large', shelf.large)
  window.addEventListener('popstate',()=>{if(!restoreReaderTool())restore()})
  const attached = document.getElementById('local-readings')
  if (attached?.textContent) {
    try { open(attached.textContent, false, !!document.querySelector('meta[name="scripture-copy"]')) }
    catch { status.textContent = 'The attached readings could not be opened.' }
    attached.remove()
  } else {
    const preview = new Reader(openLibrary(JSON.stringify(sample)))
    syncSky = atlas(scripture,preview,inspectStar,place=>{
      if (!reader && scripture.listings.length) return openEdition(place.edition,'',false,place)
      if (!reader) reader=preview
      if (el('workspace').hidden) {
        if (online()) return openEdition(place.edition,'',false,place)
        return enter(place,false)
      }
      jump(place)
    },(context,edges,trigger,place,network)=>{
      showPanel('stars','References')
      opener=trigger
      const notes=edges.flatMap(e=>e.notes??[])
      const groups=edges.flatMap(e=>e.group?[e.group]:[])
      const refs=new Set(edges.flatMap(e=>e.published?[...e.published.refs]:[]))
      if (network && (groups.length || refs.size)) {
        linkTask=new AbortController()
        if (context && notes.length) renderReferences(context,panel,p=>{
          closePanel(false)
          openEdition(p.edition,'',false,p)
        },true,false,notes)
        if (refs.size) void publisherPanel(panel,network,refs,scripture,linkTask.signal,p=>{
          closePanel(false)
          openEdition(p.edition,'',false,p)
        })
        if (groups.length) void networkPanel(panel,network,groups,scripture,place,linkTask.signal,p=>{
          closePanel(false)
          openEdition(p.edition,'',false,p)
        })
        return
      }
      if (!context) return
      renderReferences(context,panel,p=>{
        closePanel(false)
        if (!el('workspace').hidden) return jump(p)
        if (online()) openEdition(p.edition,'',false,p)
        else enter(p,false)
      },online(),false,notes)
    },guide,openGuide,(title,trigger)=>{
      showPanel('stars',title)
      opener=trigger
      return panel
    },sources.sky || historyPanel.sky || figureAccess?{...sources.sky,writings:historyPanel.sky,...(figureAccess?{figure:(p:Person,preview=false)=>cosmos?.person(p,preview)}:{})}:undefined,mapAddress,endPreview)
    if (guide && scripture.listings.length)
      whole=wholeSky(scripture,p=>openEdition(p.edition,'',false,p),inspectStar,net,()=>{
        const r=syncSky?.selection()
        return r?.editions===scripture.editions?r.place:undefined
      },(p,links)=>mapAddress(new Reader(scripture.editions,p),links),endPreview)
    for(const id of ['freeSky','rings']){
      button(id).addEventListener('click',()=>{
        const p=whole?.selection()
        if(p)syncSky?.(new Reader(scripture.editions,p),true)
      },true)
      button(id).addEventListener('click',refreshMapAddress)
    }
    button('home').title='Return to the star map'
    button('home').textContent='← Map'
    button('closeLibrary').hidden=false
    restore()
    if (whole && !location.hash && new URLSearchParams(location.search).get('view')==='all')
      button('allVerses').click()
    else if (new URLSearchParams(location.search).has('year')) {
      button('year').hidden=false
      if (!location.hash) {welcome(true);year('year')}
    } else if (!location.hash && new URLSearchParams(location.search).has('history')) {
      welcome(true)
      showHistory()
    } else if (guide && !location.hash && new URLSearchParams(location.search).has('sources')) {
      welcome(true)
      sourceIndex(button('sourceIndex'))
    }
  }
  button('cosmos').hidden=!syncSky
  file.disabled = button('sample').disabled = false
}

void start()

// The root font can change independently of the viewport.
function measure(){
  const root=document.documentElement
  const rem=parseFloat(getComputedStyle(root).fontSize)
  const width=innerWidth/rem
  const spacious=width<18 || (rem>18 && width<22)
  root.classList.toggle('spacious',spacious)
  // Root text enlargement can leave less room than viewport media queries predict.
  root.classList.toggle('compactNav',width<66)
  root.classList.toggle('stackSky',spacious || (width<39 && (innerWidth>704 || innerHeight/rem<31)) ||
    (innerHeight/rem<24 && innerWidth<=560))
  placeMenu()
}
const ruler=document.createElement('div')
ruler.style.cssText='position:absolute;width:1rem;height:1px;pointer-events:none;visibility:hidden;top:0'
document.body.append(ruler)
new ResizeObserver(measure).observe(ruler)
window.addEventListener('resize',measure)
measure()
