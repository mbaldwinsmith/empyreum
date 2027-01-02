import { fragment, reference } from './places'
import type { Reader } from './reader'

const el=(id:string)=>document.getElementById(id)!
const dialog=el('quiet') as HTMLDialogElement
const trail=new Map<string,string>()
let previous:Reader['editions'] | undefined

function line(container:HTMLElement,text:string) {
  const p=document.createElement('p')
  p.textContent=text
  container.append(p)
  return p
}

export function lectio(reader:Reader, evidence:(container:HTMLElement)=>void) {
  // Only explicitly chosen trail entries are printed. Never carry a private
  // file's trail into another library, or persist a history of prayer.
  if (previous!==reader.editions) trail.clear()
  previous=reader.editions
  const {verse,end}=reader.place
  const name=reference(reader.editions,reader.place)
  const key=fragment(reader)
  const text=el('quietText'), refs=el('quietRefs')
  el('quietTitle').textContent=name
  el('quietEdition').textContent=reader.edition.title
  el('quietCredit').textContent=[reader.edition.source.credit,reader.edition.notice].filter(Boolean).join(' · ')
  text.replaceChildren()
  const verses=reader.chapter.verses
  for (const row of verse===null ? verses : verses.slice(verse,(end??verse)+1)) {
    const p=line(text,row.text)
    p.lang=row.language??reader.edition.language
    p.dir=row.direction??reader.edition.direction
    if (row.kind==='publisher-note') p.className='note'
  }
  refs.replaceChildren()
  evidence(refs)
  refs.querySelectorAll('.correction').forEach(d=>d.remove())
  refs.querySelectorAll('details').forEach(d=>d.open=true)
  const details=el('quietNotes') as HTMLDetailsElement
  details.open=false
  function update() {
    el('trailToggle').textContent=trail.has(key)?'Remove from trail':'Add to trail'
    el('trail').replaceChildren()
    trail.forEach(label=>line(el('trail'),label))
    el('trailTitle').hidden=!trail.size
    el('clearTrail').hidden=!trail.size
  }
  el('trailToggle').onclick=()=>{
    if (trail.has(key)) trail.delete(key)
    else trail.set(key,reader.edition.title+' · '+name+' — '+reader.edition.source.credit)
    update()
  }
  el('clearTrail').onclick=()=>{trail.clear();update()}
  update()
  // Preserve the paragraph at the edge of the reading area, independently
  // of changes to line breaks or the number of rows in the sticky toolbar.
  const bar=dialog.querySelector<HTMLElement>('.quietBar')!
  const edge=()=>Math.max(dialog.getBoundingClientRect().top,bar.getBoundingClientRect().bottom)
  let anchor:Element|undefined,offset=0
  // The scroll event queued by a size change can run *after* the next
  // reflow, before ResizeObserver. Ignore that stale pixel position.
  let width=text.offsetWidth,height=text.offsetHeight,toolbar=bar.offsetHeight
  function capture(){
    if(text.offsetWidth!==width || text.offsetHeight!==height || bar.offsetHeight!==toolbar)return
    const top=edge()
    anchor=Array.from(text.children).find(row=>row.getBoundingClientRect().bottom>top+2)
    if(anchor){
      offset=anchor.getBoundingClientRect().top-top
      if(offset>20)anchor=undefined
    }
  }
  function restore(){
    width=text.offsetWidth
    height=text.offsetHeight
    toolbar=bar.offsetHeight
    if(dialog.open && anchor?.isConnected)
      dialog.scrollTop+=anchor.getBoundingClientRect().top-edge()-offset
  }
  const observer=new ResizeObserver(restore)
  observer.observe(text)
  observer.observe(bar)
  dialog.style.overflowAnchor='none'
  dialog.onscroll=capture
  dialog.addEventListener('close',()=>{
    observer.disconnect()
    dialog.onscroll=null
  },{once:true})
  el('quietSize').onclick=()=>{
    capture()
    dialog.classList.toggle('larger')
    restore()
  }
  el('quietPrint').onclick=()=>{
    const wasOpen=details.open
    details.open=true
    window.addEventListener('afterprint',()=>{details.open=wasOpen},{once:true})
    window.print()
  }
  el('quietExit').onclick=()=>dialog.close()
  dialog.showModal()
  dialog.scrollTop=0
  restore()
}
