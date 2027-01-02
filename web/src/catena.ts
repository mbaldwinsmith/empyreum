import {action, external, tag} from './guide'
import {concordance, hasIndex, readings, type Parallel} from './concordance'
import {reference} from './places'
import {writingLink} from './journeys'
import type {Reader} from './reader'
import type {Archive} from './history'
import {loadUnit} from './history-panel'
import pin from './semantic-pin.json'
import './catena.css'

type ParallelReader=(r:Reader,index:number,signal:AbortSignal)=>Promise<Reader|null>
let lookup:ParallelReader
type Directory=(signal:AbortSignal)=>Promise<Archive>
const el=(id:string)=>document.getElementById(id)!
const dialog=(id:string)=>el(id) as HTMLDialogElement
let revision=0
let active:AbortController|undefined
function selection(r:Reader){
  const {verse,end}=r.place
  return verse===null?r.chapter.verses:r.chapter.verses.slice(verse,(end??verse)+1)
}
function supported(r:Reader){
  return r.edition.source.id===pin.edition && r.edition.source.snapshot===pin.snapshot &&
    !!el('semantic-links') && !(pin.withdrawn as string[]).includes(pin.accepted)
}
function targets(row:Parallel,ids:Set<string>){
  const groups:[string,string[]][]=[[row[2],row[3]],...row[5]??[]]
  return groups.filter(([,vs])=>vs.some(v=>ids.has(v)))
}
export function refreshChain(r:Reader,published:boolean){
  const current=++revision
  const btn=el('catena')
  btn.hidden=!published || !hasIndex()
  btn.textContent='Fathers'
  if(btn.hidden || !supported(r))return
  const selected=new Set(selection(r).map(v=>v.id))
  void readings().then(rows=>{
    if(current!==revision)return
    const marked=new Set<string>()
    let count=0
    for(const row of rows){
      if(targets(row,selected).length)count++
      for(const id of row[3])marked.add(id)
      for(const [,vs] of row[5]??[])for(const id of vs)marked.add(id)
    }
    if(count)btn.textContent+=' · '+count
    r.chapter.verses.forEach((v,i)=>{
      const anchor=el('passages').children[i]?.querySelector('button')
      if(!anchor || !marked.has(v.id))return
      anchor.classList.add('hasReading')
      anchor.title='Select this verse, then open Fathers for reviewed readings'
      anchor.setAttribute('aria-description',anchor.title)
    })
  }).catch(()=>{ /* The panel reports verification failures. */ })
}

function preferences(reader:()=>Reader){
  const fields=['palette','scale','leading','margin'].map(id=>el(id) as HTMLSelectElement)
  const key='empyreum.appearance.v1'
  function apply(persist=true){
    const scroller=el('readerBody')
    const bounds=scroller.getBoundingClientRect()
    const visible=(node:Element)=>{
      const box=node.getBoundingClientRect()
      return box.top<bounds.bottom && box.bottom>bounds.top
    }
    const selected=el('passages').querySelector('[aria-current]')
    const anchor=selected && visible(selected)?selected:Array.from(el('passages').children).find(visible)
    const top=anchor?.getBoundingClientRect().top
    const values=fields.map(x=>x.value)
    const root=document.documentElement
    root.dataset.page=values[0]!
    root.dataset.size=values[1]!
    root.style.setProperty('--leading',values[2]!)
    root.style.setProperty('--margin',values[3]!)
    if(anchor && top!==undefined)scroller.scrollTop+=anchor.getBoundingClientRect().top-top
    if(persist)try{localStorage.setItem(key,JSON.stringify(values))}catch{ /* Session only. */ }
  }
  try{
    const stored:unknown=JSON.parse(localStorage.getItem(key)??'null')
    if(Array.isArray(stored))fields.forEach((field,i)=>{
      if(Array.from(field.options).some(o=>o.value===stored[i]))field.value=stored[i]
    })
  }catch{ /* Defaults. */ }
  fields.forEach(f=>f.onchange=()=>apply())
  apply(false)
  el('resetType').onclick=()=>{
    fields.forEach(f=>f.selectedIndex=Math.max(0,Array.from(f.options).findIndex(o=>o.defaultSelected)))
    apply()
  }
  el('appearance').onclick=()=>{
    const r=reader(), sample=el('typeSample'),line=selection(r)[0]
    sample.textContent=line?.text??''
    sample.dir=line?.direction??r.edition.direction
    sample.lang=line?.language??r.edition.language
    showReaderDialog(dialog('appearancePanel'))
  }
}

function witness(row:Parallel,ids:Set<string>,a:Archive,signal:AbortSignal){
  const [digest,p,,,note]=row
  const unit=a.units.find(u=>u.digest===digest)
  const item=tag('article')
  item.className='witness'
  const ref=targets(row,ids).map(t=>t[0]).join(' · ')
  if(!unit){
    item.append(tag('p',ref+' · Writing unavailable in this collection.'))
    return item
  }
  const name=unit.voice?.author??a.periods[unit.period]!.name
  const related=[...row[5]??[],[row[2],row[3]] as [string,string[]]]
    .filter(([,vs])=>!vs.some(v=>ids.has(v))).map(([label])=>label)
  const qualified=note.startsWith('Qualified comparison · ')
  item.append(tag('small',ref+'  ·  '+(qualified?'Qualified comparison':'Reviewed parallel')),
    tag('h3',name),tag('p',unit.title+' · ¶'+p))
  if(related.length)item.append(tag('p','Also linked to '+related.join(' · ')))
  if(unit.voice){
    item.append(tag('strong',unit.voice.status))
    for(const flag of unit.voice.flags)item.append(tag('p',flag))
  }
  if(unit.conflict)item.append(tag('p','Opening verse withheld · '+unit.conflict))
  const gloss=tag('p',note.replace(/^Qualified comparison · /,''))
  gloss.prepend(tag('b','Editorial note · '))
  gloss.className='gloss'
  const link=external('Open writing in new tab',writingLink(unit,p))
  const context=name+' · '+unit.title+' · ¶'+p
  link.setAttribute('aria-label','Open writing in new tab · '+context)
  const body=paragraph(unit,p,signal)
  body.querySelector('summary')!.setAttribute('aria-label','Read paragraph '+p+' · '+context)
  item.append(gloss,body,link)
  return item
}

function paragraph(unit:Archive['units'][number],p:number,signal:AbortSignal){
  const text=tag('details'),content=tag('div')
  text.append(tag('summary','Read paragraph '+p),content)
  async function show(){
    const status=tag('p','Checking source…')
    status.role='status'
    content.replaceChildren(status)
    try{
      await loadUnit(unit,signal)
      if(signal.aborted)return
      const lines=unit.paragraphs
      if(!lines[p-1])throw Error()
      const credit=tag('p',unit.credit)
      credit.className='sourceCredit'
      content.replaceChildren(tag('blockquote',lines[p-1]),credit)
      const context=tag('details')
      context.append(tag('summary','Surrounding paragraphs'))
      for(const i of [p-1,p+1])if(lines[i-1])context.append(tag('p','¶'+i+' · '+lines[i-1]))
      if(context.childElementCount>1)content.append(context)
      if(unit.anf && unit.anf.length>1){
        const files=tag('details')
        files.append(tag('summary','Source files for this work'))
        for(const file of unit.anf)files.append(external(file.path,file.url))
        content.append(files)
      }else content.append(external('Source transcription',unit.url))
      if(unit.voice?.reference)content.append(external('Attribution evidence',unit.voice.reference))
    }catch{
      if(!signal.aborted)content.replaceChildren(tag('p','The paragraph could not be verified.'),action('Retry paragraph',show))
    }
  }
  text.ontoggle=()=>{if(text.open&&!content.childElementCount)void show()}
  return text
}

async function reviewed(r:Reader,directory:Directory,host:HTMLElement,signal:AbortSignal){
  const status=tag('p','Checking reviewed readings…')
  status.role='status'
  host.replaceChildren(status)
  try{
    let source=r
    if(!supported(r)){
      const index=r.editions.findIndex(e=>e.source.id===pin.edition && e.source.snapshot===pin.snapshot)
      if(index<0 || !el('semantic-links') || (pin.withdrawn as string[]).includes(pin.accepted)){
        status.textContent='Reviewed readings are unavailable for this release. Check the other evidence below.'
        return
      }
      const parallel=await lookup(r,index,signal)
      signal.throwIfAborted()
      if(!parallel || !supported(parallel)){
        status.textContent='No verified route to the reviewed edition for this whole selection. Try a shorter passage or check the other evidence below.'
        return
      }
      source=parallel
      host.prepend(tag('p','Checked against '+source.edition.title+' · '+reference(source.editions,source.place)+
        '. Numbering and wording can differ. Your original passage remains above.'))
    }
    const ids=new Set(selection(source).map(v=>v.id))
    const rows=(await readings()).filter(row=>targets(row,ids).length)
    signal.throwIfAborted()
    if(!rows.length){
      status.textContent='No reviewed parallel for this selection. Printed references or shared wording may still be available.'
      return
    }
    const a=await directory(signal)
    if(signal.aborted)return
    const search=tag('input')
    search.type='search'
    search.placeholder='Filter by writer, work or theme'
    search.setAttribute('aria-label','Filter reviewed readings')
    const list=tag('div')
    const cards=rows.map(row=>witness(row,ids,a,signal))
    const missing=cards.filter(c=>!c.querySelector('h3')).length
    if(missing)host.append(tag('p',missing+' unavailable. Reconnect and reopen the Catena to retry.'))
    list.append(...cards)
    const labels=cards.map(c=>Array.from(c.children,n=>n.textContent).join(' ').toLowerCase())
    function filter(){
      let n=0
      cards.forEach((c,i)=>{
        c.hidden=!labels[i]!.includes(search.value.trim().toLowerCase())
        if(!c.hidden)n++
      })
      status.textContent=(n===cards.length?n:n+' of '+cards.length)+' reviewed '+(cards.length===1?'reading':'readings')
    }
    filter()
    search.oninput=filter
    if(rows.length>1)host.append(search)
    host.append(list)
  }catch{
    if(!signal.aborted)host.replaceChildren(tag('p','Reviewed readings could not be verified.'),action('Retry readings',()=>reviewed(r,directory,host,signal)))
  }
}

function openChain(r:Reader,directory:Directory){
  const chain=dialog('chain'),leaf=el('leaf'),host=el('witnesses')
  const controller=active=new AbortController()
  const title=reference(r.editions,r.place)
  leaf.replaceChildren(tag('small',r.edition.title),tag('h2',title))
  const skip=action('Skip to evidence',()=>{host.focus();host.scrollIntoView({block:'start'})})
  skip.id='toEvidence'
  leaf.append(skip)
  for(const v of selection(r)){
    const p=tag('p'),line=tag('bdi',v.text)
    line.lang=v.language??r.edition.language
    line.dir=v.direction??r.edition.direction
    p.append(tag('sup',v.label+' '),line)
    if(v.kind==='publisher-note')p.prepend('Publisher’s note · ')
    leaf.append(p)
  }
  leaf.append(tag('small',r.edition.source.credit))
  const overview=tag('div'),other=tag('div')
  const key=tag('details')
  key.append(tag('summary','How to read the Catena'),tag('p','A star marks a verse covered by a reviewed reading. Counts include overlapping ranges and may include several readings by one author. Notes are editorial. Source paragraphs can contain headings and editorial material. Links marked ↗ open in a new tab.'))
  host.replaceChildren(key,overview,other)
  other.append(tag('h3','Other evidence'),tag('p','A printed marker or shared English wording alone cannot establish a quotation.'))
  const boxes=tag('div')
  other.append(boxes)
  concordance(boxes,r,undefined,(item,link,digest,p)=>{
    link.target='_blank'
    link.rel='noopener'
    link.append(' ↗')
    const inspect=action('Inspect paragraph '+p,async()=>{
      inspect.disabled=true
      try{
        const a=await directory(controller.signal)
        const u=a.units.find(x=>x.digest===digest)
        if(!u)throw Error()
        if(!item.isConnected || controller.signal.aborted)return
        const panel=paragraph(u,p,controller.signal)
        if(u.voice)for(const flag of u.voice.flags)inspect.before(tag('p',flag))
        if(u.conflict)inspect.before(tag('p','Opening verse withheld · '+u.conflict))
        inspect.replaceWith(panel)
        panel.open=true
        panel.querySelector('summary')!.focus()
      }catch{
        inspect.disabled=false
        inspect.textContent='Unavailable · Retry paragraph '+p
      }
    })
    item.append(inspect)
  })
  showReaderDialog(chain)
  chain.querySelector('.folio')!.scrollTop=leaf.scrollTop=host.scrollTop=0
  void reviewed(r,directory,overview,controller.signal)
}
// A tool sits one Back gesture above its passage, at the same shareable URL.
let toolURL:string|undefined
let toolEntry=false
function showReaderDialog(panel:HTMLDialogElement){
  panel.showModal()
  try {
    if(history.state?.readerTool!==panel.id)history.pushState({readerTool:panel.id},'')
    toolEntry=true
    toolURL=location.href
  }catch{ /* Native Done and Escape still work without History access. */ }
}

export function restoreReaderTool(){
  if(toolURL!==location.href){
    toolURL=undefined
    toolEntry=false
    return false
  }
  const id=history.state?.readerTool
  if(id==='chain'||id==='appearancePanel'){
    el(id==='chain'?'catena':'appearance').click()
    return true
  }
  // Never swallow an ordinary Back to this URL after another verse was selected.
  if(!toolEntry)return false
  toolEntry=false
  leaveChain()
  return true
}

export function leaveChain(){
  for(const id of ['chain','appearancePanel'])if(dialog(id).open)dialog(id).close()
}
export function bindReader(reader:()=>Reader,directory:Directory|undefined,parallel:ParallelReader){
  lookup=parallel
  preferences(reader)
  for(const id of ['chain','appearancePanel']){
    const panel=dialog(id)
    panel.addEventListener('close',()=>{
      if(!panel.open && history.state?.readerTool===id)history.back()
    })
  }
  const more=el('moreTools')
  more.onclick=()=>more.setAttribute('aria-expanded',String(more.getAttribute('aria-expanded')!=='true'))
  const size=el('division').querySelector('input')!
  size.oninput=()=>dialog('chain').style.setProperty('--share',size.value+'%')
  if(directory)el('catena').onclick=()=>openChain(reader(),directory)
  dialog('chain').onclose=()=>{
    if(dialog('chain').open)return
    active?.abort()
    el('witnesses').replaceChildren()
    el('leaf').replaceChildren()
  }
}
