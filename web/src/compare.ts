import type { Reader, Place } from './reader'
import type { Scripture } from './scripture'
import { reference } from './places'
import { action, external, matched, select, tag, type Cell, type Guide } from './guide'
import { correction } from './correction'

export function resolveCell(s:Scripture,edition:number,cell:Cell):Place {
  const [key,code,label,verses]=cell
  const e=s.editions[edition]!
  if (e.source.id!=='edition:'+key || !verses.length) throw Error('Wrong source')
  const book=e.books.findIndex(b=>b.code===code)
  const chapter=e.books[book]!.chapters.findIndex(c=>c.label===label)
  const lines=e.books[book]!.chapters[chapter]!.verses
  const verse=lines.findIndex(v=>v.label===verses[0])
  if (verse<0 || !verses.every((v,i)=>lines[verse+i]?.label===v && lines[verse+i]?.kind==='text'))
    throw Error('Unverified range')
  return {edition,book,chapter,verse,end:verses.length>1?verse+verses.length-1:undefined}
}

export type PairPosition={index:number,label:string,edition:number,manual?:Place|undefined}

export function compare(panel:HTMLElement,g:Guide,r:Reader,s:Scripture,open:(p:Place,position:PairPosition)=>void,
                        mapped:(index:number)=>Place|null,restore?:PairPosition) {
  const key=r.edition.source.id.slice(8)
  const edition=r.place.edition
  const start=r.place.verse??0
  const lines=r.chapter.verses.slice(start,r.place.end===undefined?
    (r.selected?start+1:undefined):r.place.end+1)
  const rows=matched(g.rows,key,r.book.code,r.chapter.label)
  const aligned=lines.map(v=>rows.find(row=>row.cells.some(([k,,,vs])=>k===key && vs.includes(v.label))))
  const pick=select('Compare with')
  const manual=tag('details')
  const books=select('Other book')
  const chapters=select('Other chapter')
  const status=tag('p')
  status.setAttribute('role','status')
  const content=tag('div')
  content.className='pairs'
  const foot=tag('details')
  const info=tag('div')
  manual.append(tag('summary','Choose a chapter manually'),books,chapters)
  foot.append(tag('summary','Sources and numbering'),info)
  const editions=s.listings.flatMap((e,i)=>i===edition?[]:[new Option(e.title,String(i))])
  pick.append(...editions)
  const otherKey=(i:number)=>s.editions[i]!.source.id.slice(8)
  const candidates=editions.filter(o=>aligned.some(row=>row?.cells.some(([k])=>k===otherKey(Number(o.value)))))
  const target=candidates.find(o=>aligned.some(row=>row?.cells.some(([k,,ch])=>
    k===otherKey(Number(o.value)) && ch!==r.chapter.label))) ?? candidates[0]
  if (target) pick.value=target.value
  if(restore)pick.value=String(restore.index)
  const auto=action('Restore alignment',()=>{manual.open=false;void refresh(false)})
  const controls=tag('div')
  controls.className='pairControls'
  controls.append(pick,auto)
  panel.append(tag('h3',r.edition.title+' · '+reference(r.editions,r.place)),controls,manual,status,content,foot)
  let job:AbortController|undefined
  let manualPlace:Place|undefined
  function passage(p:Place) {
    const e=s.editions[p.edition]!
    const c=e.books[p.book]!.chapters[p.chapter]!
    const col=tag('div')
    const label=reference(s.editions,p)
    const button=action(label,()=>open(p,{index:Number(pick.value),label,edition:p.edition,manual:manualPlace}))
    button.dataset.edition=String(p.edition)
    col.append(button)
    const subset=p.verse===null?c.verses:c.verses.slice(p.verse,(p.end??p.verse)+1)
    for (const v of subset) {
      const line=tag('p')
      line.lang=e.language
      line.dir=e.direction
      line.append(tag('sup',v.label+' '),v.kind==='text'?v.text:'Publisher’s note only · not indexed')
      col.append(line)
    }
    return col
  }
  async function refresh(independent:boolean) {
    job?.abort()
    job=new AbortController()
    const {signal}=job
    const index=Number(pick.value)
    const right=s.editions[index]!
    const k=otherKey(index)
    const targets=aligned.map(row=>row?.cells.find(([id])=>id===k))
    auto.hidden=!independent
    if (!independent) {
      books.replaceChildren()
      chapters.replaceChildren()
      show.disabled=true
    }
    status.textContent='Checking the selected edition…'
    content.replaceChildren()
    info.replaceChildren()
    for (const idx of [edition,index]) {
      const src=s.listings[idx]!
      info.append(tag('p',src.source.credit),external(src.title,src.terms))
    }
    info.append(tag('p','These are passage correspondences. Wording and verse boundaries can differ. Selected numbering rules were tested against the texts. Where the rules conflict, the checked readings take precedence.'),
      external(g.step.credit,g.step.source),external('Licence',g.step.terms))
    try {
      await s.index(index,signal)
      signal.throwIfAborted()
      if (!independent) {
        books.replaceChildren(...right.books.map((b,i)=>new Option(b.name,String(i))))
        chapters.replaceChildren()
        const same=right.books.findIndex(b=>b.code===r.book.code)
        const hint=targets.find(cell=>cell!==undefined)
        books.selectedIndex=hint?right.books.findIndex(b=>b.code===hint[1]):Math.max(0,same)
        listChapters()
        if (hint) chapters.value=hint[2]
        show.disabled=false
      }
      const hasBook=right.books.some(b=>b.code===r.book.code) || Object.values(g.catalogues[k]??{})
        .some(list=>list.some(v=>v.code===r.book.code && v.sources.length))
      const fragment=document.createDocumentFragment()
      const pair=(left:HTMLElement,other:HTMLElement)=>{
        const div=tag('div')
        div.className='pair'
        left.prepend(tag('small',r.edition.title))
        other.prepend(tag('small',right.title))
        div.append(left,other)
        fragment.append(div)
        return div
      }
      if(!independent && restore?.manual && restore.index===index){
        books.selectedIndex=restore.manual.book
        listChapters()
        chapters.selectedIndex=restore.manual.chapter
        independent=true
        auto.hidden=false
      }
      manualPlace=undefined
      const match=!independent && r.selected && !aligned.some(Boolean) ? mapped(index) : null
      if(match){
        await s.read(match,signal)
        signal.throwIfAborted()
        pair(passage(r.place),passage(match))
        status.textContent='Matched through the same audited Scripture reference. Wording may differ.'
      } else if (independent) {
        const p={edition:index,book:books.selectedIndex,chapter:chapters.selectedIndex,verse:null}
        await s.read(p,signal)
        signal.throwIfAborted()
        manualPlace=p
        pair(passage(r.place),passage(p))
        status.textContent='Manual comparison · no correspondence implied.'
      } else {
        const places=targets.map(cell=>cell?resolveCell(s,index,cell):null)
        const unique=new Map(places.flatMap(p=>p?[[p.book+'/'+p.chapter,p] as const]:[]))
        await Promise.all([...unique.values()].map(p=>s.read(p,signal)))
        signal.throwIfAborted()
        let count=0
        const used=new Set<Cell>()
        for (const [i,line] of lines.entries()) {
          const target=targets[i]
          const p=places[i]
          if (target && p) {
            if (used.has(target)) continue
            used.add(target)
            const row=aligned[i]!
            const left=resolveCell(s,edition,row.cells.find(([id])=>id===key)!)
            const div=pair(passage(left),passage(p))
            const name=row.name+' · '+reference(s.editions,left)+' ↔ '+reference(s.editions,p)
            const evidence=tag('div')
            evidence.className='pairEvidence'
            evidence.append(tag('small',row.name),correction({id:'alignment/'+key+'/'+line.id+'/'+k,revision:g.revision,claim:name}))
            div.append(evidence)
            count++
          } else {
            const missing=!hasBook && !targets.some(Boolean)
            const blank=tag('div')
            blank.append(tag('p',line.kind!=='text'?'Not indexed · publisher’s note only':
              aligned[i]?.unnumbered===k?'No numbered counterpart. This heading is unnumbered in the source.':
              missing?'Missing in this edition.':'Awaiting alignment.'))
            pair(passage({...r.place,verse:start+i,end:undefined}),blank)
          }
        }
        status.textContent=count?count+' matched passage'+(count===1?'':'s')+' · select a reference to read it in context.':
          aligned.some(row=>row?.unnumbered===k)?'No numbered counterpart in this edition.':
          hasBook?'Awaiting alignment. Choose a chapter manually to read alongside.':'Book missing in this edition. Choose another edition or a different book.'
      }
      content.replaceChildren(fragment)
      if(restore){
        const selected=Array.from(content.querySelectorAll('button')).find(b=>b.textContent===restore?.label && b.dataset.edition===String(restore?.edition))
        restore=undefined
        selected?.focus()
        selected?.scrollIntoView({block:'center'})
      }
      if (independent) manual.open=false
    } catch {
      if (!signal.aborted) {
        status.textContent='Comparison unavailable offline or the reading could not be verified. '
        status.append(action('Try again',()=>void refresh(independent)))
      }
    }
  }
  function listChapters() {
    const b=s.editions[Number(pick.value)]!.books[books.selectedIndex]!
    chapters.replaceChildren(...b.chapters.map(c=>new Option(c.label)))
  }
  const show=action('Read alongside',()=>void refresh(true))
  manual.append(show)
  books.onchange=listChapters
  pick.onchange=()=>{manual.open=false;void refresh(false)}
  void refresh(false)
  return ()=>job?.abort()
}
