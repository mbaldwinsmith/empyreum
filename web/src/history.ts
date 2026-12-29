import {catalogue} from './connections'
import {nameQuery} from './saints'
import { readerURL } from './site'
import { concordance } from './concordance'
import { writingLink, isOpening } from './journeys'
import { action, external, select, tag } from './guide'
import book from './incarnation.json'
import pin from './history-pin.json'

type Dating={start:number,end:number,approx:boolean,credit:string,url:string}
type Period={name:string,key?:string,kind:'event'|'reception'|'edition'|'manuscript',dates:Dating[]}
type Voice={author:string,folder:string,group:string,status:string,flags:string[],related:string,reference:string,witness:string}
export type Unit={voice?:Voice,anf?:{path:string,url:string}[],body?:string,number:number,title:string,period:number,volume:number,credit:string,section:string,
  digest:string,url:string,conflict:string|null,compared:boolean,paragraphs:string[],ref:null|{label:string,printed:string,sid:string}}
export type Archive={earlyMissing?:boolean,voiceBulk?:string,voicesMissing?:boolean,version:number,edition:string,snapshot:string,periods:Period[],units:Unit[],books:Record<string,string>,
  exceptions:{reason:string,path:string,url:string}[]}
export type ReceptionFilters={collection:string,kind:string,century:string,chronology:boolean}
export type ReceptionLink={
  (path?:string):string
  filters:Partial<ReceptionFilters>
  update:(filters:ReceptionFilters)=>void
}
type Selection={label:string,ids:Set<string>,edition:string,snapshot:string}

export async function readHistory(json:string):Promise<Archive> {
  const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json))
  if (Array.from(new Uint8Array(raw),v=>v.toString(16).padStart(2,'0')).join('')!==pin.sha256)
    throw Error('Changed history packet')
  return JSON.parse(json)
}

export const dateLabel=(d:Dating)=>(d.approx?'c. ':'')+d.start+(d.end===d.start?'':'–'+d.end)+' AD'
const kinds={event:'Event',reception:'Reception · series',edition:'Edition',manuscript:'Manuscript'}
function when(p:Period) {
  const box=tag('div')
  box.append(tag('small',kinds[p.kind]+(p.dates.length?'':' · Date unknown in this collection')))
  for (const [i,d] of p.dates.entries()) {
    const line=tag('div')
    line.append(tag('strong',(i?'Alternative · ':'')+dateLabel(d)),tag('span',' · '),external(d.credit,d.url))
    box.append(line)
  }
  return box
}
function top(el:HTMLElement) {
  el.tabIndex=-1
  el.focus({preventScroll:true})
  const dialog=el.closest('dialog')
  if (dialog) dialog.scrollTop=0
  else window.scrollTo(0,0)
}
function group(...items:HTMLElement[]) {
  const row=tag('div')
  row.className='hist-row'
  row.append(...items)
  return row
}
export function historyView(root:HTMLElement,data:Archive,open?:(hash:string)=>void,selection?:Selection,load?:(unit?:Unit)=>Promise<void>,initial?:Unit,locate?:(unit:Unit)=>void,section=0,line=0,returnGroup?:()=>void,journey?:ReceptionLink) {
  const {periods,units,exceptions}=data
  const address=(label:string)=>label.replace(/^\S+/,code=>data.books[code]??code)
  const period=(u:Unit)=>periods[u.period]!
  const same=selection && selection.edition===data.edition && selection.snapshot===data.snapshot
  let limit=same?selection:undefined
  let fullText=!load
  let writingType='',query='',collection='',offset=0,era:number|undefined
  let century='',chronology=false
  const pageSize=12
  const content=tag('div')
  root.className='hist'
  const reset=()=>{writingType='';century='';chronology=false;fullText=!load;query='';collection='';offset=0;era=undefined;limit=undefined}
  root.replaceChildren(group(action('Timeline',()=>{reset();timeline()}),
    action('Writings',()=>{reset();list()}),action('Sources & exceptions',review)),content)
  if(data.voicesMissing)root.prepend(tag('p','The additional writings could not be verified. The original collection remains available. Reload to retry.'))
  const key=(p:Period)=>p.key??p.name
  const series=new Map(units.map(u=>[key(period(u)),period(u).name]))
  const dated=periods.filter(p=>p.dates.length)
  const years=dated.flatMap(p=>p.dates.flatMap(d=>[d.start,d.end]))
  const start=Math.min(...years),finish=Math.max(...years)
  // Only published menu values travel with a passage. Free-text searches stay local.
  if(journey && same){
    const f=journey.filters
    if(f.collection && series.has(f.collection))collection=f.collection
    if(f.kind && units.some(u=>u.voice?.status===f.kind))writingType=f.kind
    if(f.century==='unknown' || (f.century && units.some(u=>period(u).dates.some(d=>
      d.start<=100*Number(f.century) && d.end>100*(Number(f.century)-1))) &&
      /^[1-9][0-9]?$/.test(f.century)))century=f.century
    chronology=!!f.chronology
  }
  const publishFilters=()=>journey?.update({collection,kind:writingType,century,chronology})
  publishFilters()
  function timeline() {
    const heading=tag('h2','History')
    content.replaceChildren(heading,tag('p',units.length.toLocaleString('en-GB')+' texts · '+series.size+' collections'),
      tag('p','Council dates give context. A series date describes the preaching or writing, never the biblical event, manuscript or translation. Each bar spans a proposed date range.'),
      tag('small','Timeline from '+start+' to '+finish+' AD'))
    for (const p of dated.sort((a,b)=>a.dates[0]!.start-b.dates[0]!.start)) {
      const card=tag('article')
      card.className=p.kind
      card.append(tag('h3',p.name),when(p))
      for (const [index,d] of p.dates.entries()) {
        const track=tag('div'),mark=tag('div')
        track.className='hist-track'+(index?' alternative':'')
        track.setAttribute('aria-hidden','true')
        mark.style.left=100*(d.start-start)/(finish-start+1)+'%'
        mark.style.width=100*(d.end-d.start+1)/(finish-start+1)+'%'
        track.append(mark)
        card.append(track)
      }
      const id=periods.indexOf(p)
      const count=units.filter(u=>u.period===id).length
      if (count) card.append(action('Browse '+count+' texts',()=>{era=id;collection=key(p);list()}))
      content.append(card)
    }
    const count=units.filter(u=>!period(u).dates.length).length
    content.append(tag('h3','Outside the timeline'),action('Browse '+count+' undated texts',()=>{era=-1;list()}))
    top(heading)
  }
  function review() {
    const title=tag('h2','Sources & exceptions')
    content.replaceChildren(title,tag('p','Historical English translations from the Ante-Nicene Fathers (Roberts and Donaldson, revised by Coxe) and the Nicene and Post-Nicene Fathers (NPNF), edited by Philip Schaff and, in series II, Henry Wace.'),
      external('Historical Christian Faith · Writings Database','https://github.com/HistoricalChristianFaith/Writings-Database'),
      tag('p','The additional writings include pseudonymous texts, fragments, letters to and from the named author, and later commentaries. See each attribution and its evidence. Comparison with another transcription does not establish authorship.'),
      tag('p','The repository identifies the texts as public domain. This selection was reviewed for Empyreum. CCEL volumes serve as comparison witnesses only.'),
      tag('p','The first 1,027 items passed a two-way comparison of seven-word sequences. Transcription errors may remain. Titles and attributions follow the sources. Notes and modern bibliographies are omitted. Older summaries, headings and editorial comments can remain in the text. The Psalm selections are condensed.'),
      tag('p','Only the first explicit verse in a recognised heading is linked by printed address to WEB British. This does not establish a quotation, interpretation or identical numbering across editions.'),
      tag('h3',exceptions.length+' files withheld'))
    for (const x of exceptions) {
      const line=tag('p',x.reason+' · ')
      line.append(external(x.path,x.url))
      content.append(line)
    }
    const held=units.filter(u=>u.conflict)
    content.append(tag('h3',held.length+' verse links withheld'))
    for (const u of held) {
      const line=tag('p',u.conflict+' · ')
      line.append(action(period(u).name+' · '+u.title,()=>read(u,true)))
      content.append(line)
    }
    top(title)
  }
  function read(u:Unit,reviewing=false) {
    if(u!==initial)line=section=0
    if (!u.paragraphs.length && load) {
      const state=tag('p','Opening '+u.title+'…')
      state.setAttribute('role','status')
      content.replaceChildren(state,action('Back to results',()=>reviewing?review():list(u)))
      if(returnGroup)content.append(action('Back to writing group',returnGroup))
      top(state)
      void load(u).then(()=>{
        if (state.isConnected) read(u,reviewing)
      }).catch(()=>{
        if (!state.isConnected) return
        state.textContent='This text could not be verified.'
        content.append(action('Retry text',()=>read(u,reviewing)))
      })
      return
    }
    const p=period(u)
    const heading=tag('h2',u.title)
    const back=()=>reviewing?review():list(u)
    const adjacent=units.filter(v=>period(v).name===p.name)
    const index=adjacent.indexOf(u)
    const nav=group(action('Back to results',back))
    if(returnGroup) nav.prepend(action('Back to writing group',returnGroup))
    for (const i of [index-1,index+1]) {
      const v=adjacent[i]
      if (v) nav.append(action((i<index?'Previous':'Next')+' · '+v.title,()=>read(v)))
    }
    if (locate) nav.append(action('Show in sky',()=>locate(u)))
    content.replaceChildren(nav,tag('p',p.name),heading,when(p))
    if (u.conflict) content.append(tag('p','Verse link withheld · '+u.conflict))
    if (u.ref && !u.conflict) {
      const hash=['#v1',data.edition,data.snapshot,'v',u.ref.sid].join('/')
      const text='WEB British · '+address(u.ref.label)
      content.append(tag('p','Opening address “'+u.ref.printed+'” · '+(u.compared?'comparison index agrees':'printed heading only')),
        open?action(text,()=>open(hash)):external(text,readerURL+hash))
    }
    const v=String(u.volume)
    const detail=tag('details')
    const numbered=u.digest===book.sha256
    if(u.voice){
      const v=u.voice
      content.append(tag('strong',v.author+' · '+v.status))
      for(const note of v.flags) content.append(tag('p',note))
      if(v.related){
        const related=units.filter(other=>other!==u && other.voice?.related===v.related)
        content.append(tag('h3','Compare · '+v.related),group(...related.map(other=>
          action(other.voice!.author+' · '+other.title,()=>read(other)))))
      }
      detail.append(tag('summary','Edition & evidence'),tag('p',u.credit),
        tag('p','Transmitted in the '+v.folder+' collection. Source headings and editorial comments may remain.'),
        group(external('Source transcription',u.url),external('Comparison witness',v.witness)))
      if(v.reference) detail.append(external('Attribution evidence',v.reference))
      detail.append(tag('p','Reviewed revision · '+u.digest))
    } else if(numbered){
      detail.append(tag('summary','Edition & evidence'),tag('p','NPNF II.4 · '+book.credit),
        external('Source transcription',u.url),tag('p','SHA-256 · '+u.digest),
        tag('p','All 57 sections. The editorial headings and footnotes are omitted. The transcription numbers the last paragraph of §5 as 5, where CCEL has 8. The unusual reading “impossible” in §54.3 is retained as printed in both online witnesses.'))
      content.append(tag('p','Archibald Robertson · 1892 · §§1–57'),tag('small','This historical work includes polemical language about Jews and other religious communities.'))
    } else detail.append(tag('summary','Edition & evidence'),tag('p',u.anf?'ANF '+v+' · '+u.credit:'NPNF '+v[0]+'.'+Number(v.slice(1))+' · '+u.credit),
      external('Source transcription',u.url),tag('p','SHA-256 · '+u.digest),
      external('Compare section '+u.section,'https://ccel.org/ccel/s/schaff/'+(u.anf?'anf0':'npnf')+v+'.xml#'+u.section),
      tag('p','Historical translation. Editorial summaries may be present. Footnotes omitted.'))
    for (const link of u.anf??[]) detail.append(group(external(link.path,link.url)))
    if (locate) for(const c of catalogue()){
      if(c.writing!==u.digest || !c.paragraph)continue
      const witness=tag('a',c.title+' · paragraph '+c.paragraph)
      witness.href='?view=connections&id='+encodeURIComponent(c.id)
      content.append(group(witness))
    }
    const body=tag('div')
    body.className='hist-text'
    const jump=select('Jump to a paragraph or chapter')
    jump.add(new Option('Jump to a paragraph or chapter',''))
    const sections=new Map<number,HTMLElement>()
    const blocks:HTMLElement[]=[]
    const link=tag('a','Link to this writing')
    const href=(point=0)=>{
      const path=writingLink(u,point)
      return journey && selection && isOpening(data,u,selection)?journey(path):'./'+path
    }
    if(locate){
      link.href=href()
      nav.append(link)
    }
    const matches:HTMLElement[]=[]
    u.paragraphs.forEach((line,i)=>{
      if(numbered && /^§\d+$/.test(line)){
        const n=Number(line.slice(1))
        const heading=tag('h3',line)
        blocks.push(heading)
        sections.set(n,heading)
        jump.add(new Option(line,String(body.childElementCount)))
        body.append(heading,external('Compare '+line+' at CCEL',book.sections[n-1]!))
        return
      }
      const chapter=/^chapter\s+/i.test(line)
      const block=tag(chapter && line.length<240?'h3':'p')
      if(!numbered)jump.add(new Option((i+1)+' · '+line.slice(0,58),String(i)))
      const k=query?line.toLowerCase().indexOf(query):-1
      if (k>=0) {
        block.append(line.slice(0,k),tag('mark',line.slice(k,k+query.length)),line.slice(k+query.length))
        matches.push(block)
      } else block.textContent=line
      blocks.push(block)
      body.append(block)
      if(numbered && sections.size===54 && line.startsWith('3. For He was made man')){
        const variant=tag('aside')
        variant.append(tag('strong','Textual note · §54.3'),tag('p','The source and CCEL have “impossible”. Another transcription of Robertson reads “impassible”, a word relating to freedom from suffering. The reading text retains the source wording.'),
          external('Compare the alternative reading','https://katholikon.org/athanasius/on-the-incarnation-of-the-word/54'))
        body.append(variant)
      }
    })
    function move(to:Element) {
      const el=to as HTMLElement
      const index=blocks.indexOf(el)
      if(locate && index>=0){
        link.href=href(index+1)
        link.textContent='Link to this passage · '+(index+1)
      }
      el.tabIndex=-1
      el.focus({preventScroll:true})
      el.scrollIntoView({block:'start'})
    }
    jump.onchange=()=>{if (jump.value) move(body.children[Number(jump.value)]!)}
    if(load){
      const holder=tag('div')
      concordance(holder,u,n=>{const block=blocks[n-1];if(block)move(block)})
      content.append(holder)
    }
    if(selection && isOpening(data,u,selection)){
      const context=tag('details')
      context.append(tag('summary','Opening address, dates & sources'))
      while(heading.nextSibling)context.append(heading.nextSibling)
      context.append(detail)
      content.append(context,jump)
    }else content.append(detail,jump)
    if (matches.length) content.append(action('First matching paragraph · '+matches.length+' found',()=>move(matches[0]!)))
    content.append(body,action('Back to results',back))
    top(heading)
    if(selection)heading.previousElementSibling?.scrollIntoView({block:'start'})
    const target=sections.get(section)
    if(line){
      const block=blocks[line-1]
      if(block){
        jump.value=String(Array.from(body.children).indexOf(block))
        move(block)
      } else {
        const warning=tag('p','This paragraph is unavailable. Showing the start of the writing.')
        warning.setAttribute('role','status')
        heading.after(warning)
      }
      line=0
    } else if(target && section>1){
      jump.value=String(Array.from(body.children).indexOf(target))
      move(target)
    }
    section=0
  }
  function list(returnTo?:Unit) {
    line=section=0
    const title=tag('h2','Writings')
    const search=tag('input')
    search.type='search'
    search.placeholder=load?'Title, author, passage or phrase':'Search titles, passages or full text'
    search.setAttribute('aria-label',search.placeholder)
    search.value=query
    const choose=select('Collection')
    choose.add(new Option('All collections',''))
    for (const [value,label] of series) choose.add(new Option(label,value))
    choose.value=collection
    const form=tag('form')
    const submit=tag('button','Search')
    submit.textContent=load?'Find titles & verses':'Search'
    const type=select('Writing type')
    type.add(new Option('All writing types',''))
    for(const name of [...new Set(units.flatMap(u=>u.voice?[u.voice.status]:[]))].sort())type.add(new Option(name,name))
    type.value=writingType
    type.onchange=()=>{writingType=type.value;offset=0;render()}
    const periodFilter=select('Century of series or work')
    periodFilter.add(new Option('All dates',''))
    for(let c=Math.ceil(start/100);c<=Math.ceil(finish/100);c++){
      if(units.some(u=>period(u).dates.some(d=>d.start<=100*c && d.end>100*(c-1))))
        periodFilter.add(new Option('AD '+((c-1)*100+1)+'–'+c*100,String(c)))
    }
    periodFilter.add(new Option('Date unknown','unknown'))
    periodFilter.value=century
    periodFilter.onchange=()=>{century=periodFilter.value;offset=0;render()}
    const sort=select('Writing order')
    sort.add(new Option('Collection order'))
    sort.add(new Option('Earliest proposed date first'))
    sort.selectedIndex=chronology?1:0
    sort.onchange=()=>{chronology=!!sort.selectedIndex;offset=0;render()}
    form.append(choose,type,periodFilter,sort,tag('small','Dates describe a work or series. Overlapping ranges can appear in two centuries.'),group(search,submit))
    if (load) {
      const full=action('Search full text',()=>run(true))
      full.type='button'
      form.append(group(full,tag('small','Search all writings · up to 49 MB on first use')))
    }
    const status=tag('p')
    status.setAttribute('role','status')
    const results=tag('div')
    content.replaceChildren(title)
    if (limit) content.append(tag('p','Opening addresses in '+limit.label+' · WEB British'))
    else if (selection && !same) content.append(tag('p','Passage lookup uses WEB British only. Showing the library.'))
    if (era!==undefined) content.append(era===-1?tag('p','Date unknown'):when(periods[era]!))
    const clear=action('Clear filters',()=>{reset();list()})
    if(limit){
      const filters=tag('details')
      filters.open=!!(query||collection||writingType||century||chronology)
      filters.append(tag('summary','Search & filter writings'),form,clear)
      content.append(filters,status,results)
    }else content.append(form,clear,status,results)
    let request=0
    function render() {
      publishFilters()
      const turn=++request
      if (load && query && fullText && units.some(u=>!u.paragraphs.length)) {
        status.textContent='Opening the full collection for search…'
        results.replaceChildren()
        void load().then(()=>{
          if (turn===request && results.isConnected) render()
        }).catch(()=>{
          if (turn===request && results.isConnected) status.textContent='Full text unavailable. Try again or search titles and verses.'
        })
        return
      }
      const matched=units.filter(u=>{
        const p=period(u)
        if (limit && (u.conflict || !u.ref || !limit.ids.has(u.ref.sid))) return false
        if (era!==undefined && (era===-1?p.dates.length>0:u.period!==era)) return false
        if(century && (century==='unknown'?p.dates.length>0:!p.dates.some(d=>d.start<=100*Number(century) && d.end>100*(Number(century)-1))))return false
        if (writingType && u.voice?.status!==writingType) return false
        if (collection && key(p)!==collection) return false
        if (!query) return true
        const label=u.ref?address(u.ref.label):''
        if (/^.+ \d+:\d+$/.test(query)) return [label,u.ref?.label].some(t=>t?.toLowerCase()===query)
        return [p.name,u.title,u.credit,u.voice?.folder,u.voice?.status,...(u.voice?.flags??[])].join(' ').toLowerCase().includes(nameQuery(query)) || (fullText && u.paragraphs.some(t=>t.toLowerCase().includes(query)))
      })
      if(chronology){
        const first=(u:Unit)=>Math.min(99999,...period(u).dates.map(d=>d.start))
        matched.sort((a,b)=>first(a)-first(b))
      }
      if(returnTo && matched.includes(returnTo))offset=Math.floor(matched.indexOf(returnTo)/pageSize)*pageSize
      status.textContent=limit && !matched.length && !query && !collection && !writingType && !century
        ?'No verified opening address matches this passage. Close to return to your reading.':matched.length?(offset+1)+'–'+Math.min(offset+pageSize,matched.length)+' of '+matched.length+' texts':'No matching texts in this selection.'
      results.replaceChildren()
      if (load && query && !fullText && !matched.length) status.textContent+=' Try Search full text to look inside the writings.'
      for (const u of matched.slice(offset,offset+pageSize)) {
        const card=tag('article')
        const b=action(u.title,()=>read(u))
        card.append(tag('h3',period(u).name),b,tag('p',(u.ref?address(u.ref.label)+' · ':'')+(period(u).dates.map(dateLabel).join(' or ')||'Date unknown')))
        if(u.voice) card.append(tag('small',u.voice.author+' · '+u.voice.status))
        results.append(card)
        if (u===returnTo) b.focus()
      }
      for (const to of [offset-pageSize,offset+pageSize]) if (to>=0 && to<matched.length)
        results.append(action(to<offset?'Previous page':'Next page',()=>{offset=to;render();top(title)}))
    }
    function run(all:boolean) {
      fullText=all
      offset=0
      query=search.value.trim().toLowerCase()
      render()
    }
    form.onsubmit=e=>{e.preventDefault();run(!load)}
    choose.onchange=()=>{collection=choose.value;offset=0;render()}
    render()
    if (!returnTo || !results.contains(document.activeElement)) top(title)
    returnTo=undefined
  }
  if (initial) {
    if(!limit)collection=key(period(initial))
    read(initial)
  }
  else if (selection) list()
  else timeline()
}
