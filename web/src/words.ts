/// <reference types="vite/client" />
import {catalogue} from './connections'
import {wordNotes,citation,dictionary} from './wordNotes'
import {parseGreek,parseHebrew} from './morphology'
import Lookup from './lookup.worker?worker&inline'
import { distribution, load, unpack, type Manifest, type Token, type TextBook } from './wordIndex'

const el = <T extends HTMLElement=HTMLElement>(id:string) => document.getElementById(id) as T
const select = (id:string) => el<HTMLSelectElement>(id)
const node = <K extends keyof HTMLElementTagNameMap>(tag:K,text:string) => {
  const result = document.createElement(tag)
  result.textContent = text
  return result
}
const action = (text:string, fn:()=>void) => {
  const button = node('button',text)
  button.onclick = fn
  return button
}
const modes:Record<string,string> = { exact:'Exact spelling', relaxed:'Relaxed spelling', classical:'Also i/j and u/v', lemma:'Lemma' }
const missing = 'This language pack is unavailable or has changed. Reconnect and reload the page.'
const message = (s:string) => { el('wordStatus').textContent = s }
const choices = (s:HTMLSelectElement,labels:string[]) => s.replaceChildren(...labels.map((v,i)=>new Option(v,String(i))))
const root = (id:string) => new URL('./words/'+id+'/',location.href).href

export async function openWords(pin:string) {
  el('welcome').hidden = true
  el('study').hidden = false
  message('Loading the word catalogue…')
  try {
    const m = await load<Manifest>('./words/index.json',pin)
    if (m.version!==1) throw Error()
    initialise(m)
  } catch { message(missing) }
}

function initialise({editions,links}:Manifest) {
  const notes=wordNotes(restore)
  const entries=catalogue().filter(c=>c.lemma)
  function gloss(parent:HTMLElement,lemma:string){
    if(pack().source.id!=='morphgnt-sblgnt')return
    const c=entries.find(c=>c.lemma?.normalize('NFC')===lemma.normalize('NFC'))
    if(!c)return
    const card=node('article','')
    const link=node('a',c.citation+' · study passage')
    link.href='?view=connections&id='+encodeURIComponent(c.id)
    card.append(node('strong',lemma),node('p',c.claim),node('small',c.credit??''),node('p','Possible senses vary with context.'),link)
    parent.append(card)
  }
  const source=select('witness'), book=select('nativeBook'), chapter=select('nativeChapter')
  const input=el<HTMLInputElement>('term'), mode=select('spelling')
  const results=el('matches'), body=el('nativeText'), info=el('wordInfo')
  let readingWidth=innerWidth
  window.addEventListener('resize',()=>{
    if(readingWidth===innerWidth)return
    readingWidth=innerWidth
    body.querySelector('[aria-current]')?.scrollIntoView({block:'center'})
  })
  info.tabIndex=0
  info.setAttribute('aria-label','Selected word details')
  const compare=node('section','')
  compare.className='word-compare'
  body.before(compare)
  function capture() {
    const excerpt=node('article','')
    const anchor=node('a',pack().title+' · '+volume().name+' '+chapter.value)
    anchor.href=route()
    excerpt.append(anchor,action('Remove',()=>excerpt.remove()))
    for (const line of body.querySelectorAll('p')) {
      const copy=node('p',line.textContent??'')
      copy.dir=line.dir
      copy.lang=line.lang
      excerpt.append(copy)
    }
    if (compare.childElementCount===2) compare.firstChild?.remove()
    compare.append(excerpt)
  }
  const hold=action('Keep chapter for comparison',capture)
  hold.disabled=true
  el('nativeTitle').after(hold,node('p','Keep up to two chapters, then select another language. Columns show your choices. Only cited word links indicate an alignment.'))
  const pack=()=>editions[source.selectedIndex]!
  const volume=()=>pack().books[book.selectedIndex]!
  const cache=new Map<string, TextBook>()
  let seq=0, request=0, worker:Worker|undefined
  choices(source,editions.map(e=>e.title))
  const route=(id='')=> '#w1/'+pack().stamp+'/'+encodeURIComponent(volume().name)+'/'+encodeURIComponent(chapter.value)+(id?'/'+id:'')
  function navigate(hash:string) {
    if (location.hash!==hash) history.pushState(null,'',hash)
  }
  function clear() {
    seq++
    results.replaceChildren()
    message('')
  }
  function setup(i:number) {
    clear()
    source.selectedIndex=i
    const p=pack(), s=p.source
    notes.setup(p)
    choices(book,p.books.map(b=>b.name))
    mode.replaceChildren(...p.modes.map(v=>new Option(modes[v]!,v)))
    input.value=p.example
    if (s.language==='he') mode.value='relaxed'
    input.dir=s.direction
    input.lang=s.language
    el('spellingHelp').textContent='Relaxed spelling ignores case and pointing or accents, folds final sigma and expands æ and œ.'+
      (s.language==='he'?' Lemmas use OSHB codes such as 7225. Slashes show attached parts in the word details.':'')
    const credits=el('wordCredit')
    credits.replaceChildren(node('p',s.edition),node('p',s.credit),node('p',[s.text,s.annotations,s.indexes].join(' ')),
      node('p','Empyreum separated word forms, labelled variants, normalised search keys and added local indexes. Layout and spacing adapted.'))
    s.terms.forEach((url,i)=>{
      const a=node('a',(url.includes('creativecommons.org')?'Licence':'Source')+' '+(i+1)+' ↗')
      a.href=url
      a.target='_blank'
      a.rel='noopener noreferrer'
      credits.append(a,'  ')
    })
    el('lemmaHelp').textContent=p.modes.includes('lemma')?'':'No lemma data for this edition.'
  }
  function chapters(i:number, label?:string) {
    book.selectedIndex=i
    chapter.replaceChildren(...Array.from(new Set(volume().labels.map(l=>l.split(':')[0]!)),v=>new Option(v,v)))
    if (label) chapter.value=label
  }
  function point(t:Token, label:string, pos:number, button:HTMLButtonElement, push=true) {
    body.querySelector('[aria-current]')?.removeAttribute('aria-current')
    button.setAttribute('aria-current','true')
    const [id,raw,form,upstream,analyses,variant]=t
    const heading=node('bdi',raw)
    heading.lang=pack().source.language
    info.classList.remove('expanded')
    const expand=action('Show all ↓',()=>{
      const open=info.classList.toggle('expanded')
      expand.textContent=open?'Collapse ↑':'Show all ↓'
      expand.setAttribute('aria-expanded',String(open))
      if(open)info.scrollIntoView({block:'start'})
      else button.scrollIntoView({block:'center'})
    })
    expand.className='wordExpand'
    expand.setAttribute('aria-expanded','false')
    info.replaceChildren(expand,heading,' · '+volume().name+' '+label+' · word '+(pos+1))
    notes.show(info,t,volume().name,label,pos)
    if (analyses.length>1) info.append(node('p','Multiple analyses supplied. Choose a lemma to explore its occurrences.'))
    if (upstream) info.append(' · '+upstream)
    if (variant) info.append(' · '+variant)
    if (!analyses.length) info.append(node('p','No analysis supplied for this token.'))
    for (const [lemma,grammar,normal] of analyses) {
      if (grammar) info.append(node('div','Morphology · '+grammar))
      if(grammar && pack().source.id==='morphgnt-sblgnt'){
        const expanded=parseGreek(grammar)
        if(expanded)info.append(node('small',expanded+' · MorphGNT analysis, labels expanded · CC BY-SA 3.0'))
      }
      if(grammar && pack().source.id==='oshb'){
        const expanded=parseHebrew(grammar)
        if(expanded)info.append(node('div',expanded),citation('OSHB · expanded codes · CC BY 4.0','https://hb.openscriptures.org/parsing/HebrewMorphologyCodes.html'))
      }
      if(lemma)dictionary(info,pack().source.id,lemma)
      if (normal) info.append(node('div','Normal form · '+normal))
      if(lemma)gloss(info,lemma)
      if (lemma) info.append(action('Lemma · '+lemma,()=>search(lemma,'lemma')))
    }
    info.append(action('Find '+form,()=>search(form,'exact')))
    const selected = route(id)
    if (push) navigate(selected)
    const a=node('a','Word link')
    a.href=selected
    info.append(a)
    if(!links.some(l=>l.ends.some(side=>side.some(x=>x.id===id))))info.append(node('small','No reviewed word alignment.'))
    for (const link of links) {
      const side=link.ends.findIndex(end=>end.some(v=>v.id===id))
      if (side<0) continue
      const notes=node('details','')
      notes.append(node('summary','Why these words?'),node('p',link.basis))
      for (const other of link.ends[1-side]!) {
        const [w,b,v,o]=other.where
        const to=editions.find(e=>e.source.id===w)!
        const linkButton=node('a',(side?'Return to source':link.verb)+' · '+to.title+' · '+b+' '+v+' · word '+(o+1))
        linkButton.href='#w1/'+to.stamp+'/'+encodeURIComponent(b)+'/'+encodeURIComponent(v.split(':')[0]!)+'/'+other.id
        linkButton.className='pair'
        info.append(linkButton)
      }
      info.append(notes)
    }
    info.onkeydown=e=>{
      if(e.key==='Escape'){
        info.classList.remove('expanded')
        expand.setAttribute('aria-expanded','false')
        expand.textContent='Show all ↓'
        button.focus({preventScroll:true})
        button.scrollIntoView({block:'center'})
      }
    }
    info.hidden=false
    info.scrollTop=0
  }
  async function read(target?:string|readonly [number,number], push=true) {
    const active=++request, p=pack(), b=volume(), index=book.selectedIndex, ch=chapter.value
    hold.disabled=true
    body.replaceChildren()
    info.hidden=true
    el('nativeTitle').textContent=b.name+' '+ch
    el('bookState').textContent='Opening text…'
    try {
      const lines=cache.get(b.sha) ?? await load<TextBook>(root(p.source.id)+'b'+index+'.json',b.sha)
      if (active!==request) return
      if (cache.size>=2) cache.delete(cache.keys().next().value!)
      cache.set(b.sha,lines)
      const content=document.createDocumentFragment()
      let chosen:HTMLButtonElement|undefined
      for (const [i,label] of b.labels.entries()) {
        if (!label.startsWith(ch+':')) continue
        const line=node('p','')
        line.lang=p.source.language
        line.dir=p.source.direction
        line.append(node('sup',label.slice(ch.length+1)),' ')
        let pos=0
        for (const t of lines[i]!) {
          if (typeof t==='string') { line.append(t); continue }
          const n=pos++
          const word=node('button',t[1].replaceAll('/',''))
          word.onclick=e=>{
            point(t,label,n,word)
            word.scrollIntoView({block:'center'})
            if(e.detail===0)info.focus({preventScroll:true})
          }
          word.setAttribute('aria-label',word.textContent+' · '+label+' · '+(n+1))
          if (t[5]) { word.className='variant'; word.title=t[5] }
          if (target===t[0] || (Array.isArray(target) && target[0]===i && target[1]===n)) {
            point(t,label,n,word,push)
            chosen=word
          }
          line.append(word)
        }
        if (!lines[i]!.length) line.append(node('small','No text in this source slot.'))
        content.append(line)
      }

      if (!chosen && push) navigate(route())
      body.replaceChildren(content)
      hold.disabled=false
      const state=el('bookState')
      state.textContent=''
      if(target && !chosen){
        const link=node('a','Open chapter without a word selection')
        link.href=route()
        link.onclick=e=>{
          if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
          e.preventDefault()
          navigate(route())
          state.textContent=''
          body.querySelector('button')?.focus()
        }
        state.append('Word not found in this chapter. ',link)
      }
      if (chosen) {
        chosen.focus({preventScroll:true})
        chosen.scrollIntoView({block:'center'})
      }
    } catch {
      if (active===request) { info.hidden=true; el('bookState').textContent=missing }
    }
  }
  function restore() {
    const [version,stamp,code,ch,id,...extra]=location.hash.slice(1).split('/')
    const i=editions.findIndex(e=>e.stamp===stamp)
    if (!version) { setup(0); chapters(0); void read(undefined,false); return }
    const b=editions[i]?.books.findIndex(v=>encodeURIComponent(v.name)===code) ?? -1
    if (version!=='w1'||b<0||!ch||extra.length||!editions[i]!.books[b]!.labels.some(v=>encodeURIComponent(v.split(':')[0]!)===ch)) {
      setup(0); chapters(0); body.replaceChildren(); info.hidden=true; request++
      message('This word link is unavailable in the current edition.')
      return
    }
    if (pack()?.stamp!==stamp || !book.options.length) setup(i)
    chapters(b,decodeURIComponent(ch))
    void read(id,false)
  }
  function search(value:string,kind:string) {
    clear()
    if (!value.trim()) return
    mode.value=kind
    input.value=value
    const p=pack()
    message('Searching '+p.title+'…')
    try {
      worker ??= new Lookup()
      worker.onerror=()=>{ message(missing); worker?.terminate(); worker=undefined }
      worker.onmessage=({data})=>{
        if (seq!==data.seq) return
        if (data.error) return message(missing)
        const hits:number[]=data.hits
        message(modes[kind]+' · '+hits.length.toLocaleString('en-GB')+' matches')
        const context=node('details','')
        context.append(node('summary','Passage and possible senses'))
        if(kind==='lemma')gloss(context,value.trim())
        const extra=node('div','')
        if(context.childElementCount>1)extra.append(context)
        const counts=distribution(hits)
        if (counts.size) {
          const chart=node('details','')
          chart.append(node('summary','Occurrences in '+counts.size+' books · raw counts'))
          const max=Math.max(...counts.values())
          for (const [b,n] of counts) {
            const line=node('div','')
            const bar=node('meter','')
            bar.max=max
            bar.value=n
            bar.setAttribute('aria-label',p.books[b]!.name)
            line.append(bar,' '+p.books[b]!.name+' · '+n)
            chart.append(line)
          }
          extra.append(chart)
        }
        const restrict=node('select','')
        restrict.setAttribute('aria-label','Limit matches to a book')
        restrict.add(new Option('All matching books',''))
        for(const [b,n] of counts) restrict.add(new Option(p.books[b]!.name+' · '+n,String(b)))
        const list=node('div','')
        if(counts.size>1)results.append(restrict)
        const coverage=node('select','')
        coverage.setAttribute('aria-label','Filter by coverage')
        const positions=(rows:[string,string,number][])=>new Set(rows.map(([name,label,n])=>{
          const b=p.books.findIndex(book=>book.name===name)
          return b*10000000+(p.books[b]?.labels.indexOf(label)??-1)*1000+n
        }))
        const aligned=positions(links.flatMap(l=>l.ends.flat()).filter(e=>e.where[0]===p.source.id)
          .map(({where:[,b,v,o]})=>[b,v,o]))
        const annotated=positions(notes.entries().map(n=>[n.book,n.verse,n.word-1]))
        coverage.add(new Option('All coverage',''))
        if(annotated.size){
          coverage.add(new Option('With sense note','note'))
          coverage.add(new Option('Without sense note','bare'))
        }
        coverage.add(new Option('With reviewed alignment','aligned'))
        coverage.add(new Option('Without reviewed alignment','unlinked'))
        const count=node('span','')
        count.setAttribute('role','status')
        if(hits.length)results.append(coverage,count)
        list.className='wordHits'
        results.append(list,extra)
        let filtered=hits
        let i=0
        restrict.onchange=coverage.onchange=()=>{
          filtered=restrict.value?hits.filter(h=>unpack(h)[0]===Number(restrict.value)):hits
          const filter=coverage.value
          if(filter)filtered=filtered.filter(h=>filter==='note'?annotated.has(h):filter==='bare'?!annotated.has(h):aligned.has(h)===(filter==='aligned'))
          count.textContent=filtered.length?filtered.length+(filtered.length===1?' result':' results'):'No matches with these filters.'
          i=0
          list.replaceChildren()
          list.scrollTop=0
          more()
        }
        function more() {
          const stop=Math.min(i+24,filtered.length)
          for (;i<stop;i++) {
            const [b,v,n]=unpack(filtered[i]!)
            const item=p.books[b]!, label=item.labels[v]!
            list.append(action(item.name+' '+label+' · '+(n+1),()=>{
              chapters(b,label.split(':')[0]!)
              void read([v,n])
            }))
          }
          if (i<filtered.length) {
            const next=action('More matches',()=>{next.remove();more()})
            list.append(next)
          }
        }
        more()
        el('wordStatus').scrollIntoView({block:'start'})
      }
      worker.postMessage({seq,root:root(p.source.id),mode:kind,input:value,shards:p.shards})
    } catch { message(missing) }
  }
  mode.onchange=clear
  input.oninput=clear
  source.onchange=()=>{ setup(source.selectedIndex); chapters(0); void read() }
  book.onchange=()=>{chapters(book.selectedIndex);void read()}
  chapter.onchange=()=>{void read()}
  el('lookup').onsubmit=e=>{e.preventDefault();search(input.value,mode.value)}
  window.addEventListener('hashchange',restore)
  el('wordControls').hidden=false
  const params=new URLSearchParams(location.search)
  const q=params.get('q')?.trim().slice(0,150)
  const target=editions.findIndex(e=>e.source.id===params.get('edition'))
  if(!location.hash && q && target>=0){
    setup(target)
    chapters(0)
    void read(undefined,false)
    search(q,params.get('mode')==='lemma' && pack().modes.includes('lemma')?'lemma':pack().modes.includes('relaxed')?'relaxed':'exact')
  } else restore()
}
