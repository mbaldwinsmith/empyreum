import {presentFathers} from './saints'
import {feastComparison} from './feast-comparison'
import { readerURL } from './site'
import { serviceKey, serviceTarget } from './journeys'
import { action, external, select, tag } from './guide'
import { today } from './calendar'
import pin from './supplement-pin.json'
import {early,released} from './early'

type Passage={role:string,links:{label:string,hash:string}[]}
type Service={id?:string,date:string,feast:string,name:string,type:string,url:string,passages:Passage[]}
type Use={rite:string,jurisdiction:string,basis:string,cycle:string,services:Service[]}
type Text={title:string,credit:string,volume:number,section:string,scores?:number[],lines:string[],links:{path:string,url:string,digest:string}[]}
export type Packet={version:number,edition:string,snapshot:string,editionName:string,calendar:Use[],texts:Text[]}
export type State={calendar:number,date:string,selected:number,mode:'year'|'texts'|'sources',book:number,query:string}
export const initial=():State=>({calendar:0,date:'',selected:0,mode:'year',book:-1,query:''})
export const services=(uses:Use[],i:number,date:string)=>uses[i]!.services.filter(s=>!date || s.date===date)

export async function verifyReview(raw:string):Promise<Packet> {
  const sum=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))
  if (Array.from(new Uint8Array(sum),x=>x.toString(16).padStart(2,'0')).join('')!==pin.sha256)
    throw Error('Changed review')
  return presentFathers(JSON.parse(raw))
}
function row(...items:HTMLElement[]) {
  const r=tag('div')
  r.className='hist-row'
  r.append(...items)
  return r
}
const format=(date:string)=>new Date(date+'T12:00Z').toLocaleDateString('en-GB',{dateStyle:'long',timeZone:'UTC'})
export function supplement(root:HTMLElement,data:Packet,state:State,open?:(hash:string,key?:string)=>void,published=false) {
  root.className='hist'
  const content=tag('div')
  root.replaceChildren(row(action('Liturgical Year',()=>change('year')),action('Apostolic Fathers',()=>change('texts')),
    action('Sources and scope',()=>change('sources'))),content)
  function change(mode:State['mode']) {
    state.mode=mode
    if (mode==='texts') state.book=-1
    draw()
  }
  function draw() {
    const title=tag('h2',state.mode==='year'?'Liturgical Year':state.mode==='sources'?'Sources and scope':'Apostolic Fathers')
    content.replaceChildren(title)
    if (state.mode==='year') calendar()
    else if (state.mode==='texts') texts()
    else notes()
    title.tabIndex=-1
    title.focus({preventScroll:true})
    const dialog=root.closest('dialog')
    if (dialog) dialog.scrollTop=0
    else window.scrollTo(0,0)
  }
  function calendar() {
    const use=data.calendar[state.calendar]!
    const pick=select('Calendar')
    data.calendar.forEach((c,i)=>pick.add(new Option(c.rite+' · '+c.jurisdiction,String(i))))
    pick.selectedIndex=state.calendar
    pick.onchange=()=>{state.calendar=pick.selectedIndex;state.selected=0;draw()}
    const date=tag('input')
    date.type='date'
    date.setAttribute('aria-label','Civil date')
    date.value=state.date
    const results=tag('div')
    const filter=()=>{state.selected=0;state.date=date.value;render()}
    date.onchange=filter
    const wheel=tag('div')
    wheel.className='year-wheel'
    let shownYear=''
    const jump=select('Compare published services across calendars')
    jump.add(new Option('Compare dates across calendars',''))
    const schedule=data.calendar.flatMap((c,i)=>c.services.map((s,j)=>({s,c,i,j}))).sort((a,b)=>a.s.date.localeCompare(b.s.date))
    for(const {s,c} of schedule)jump.add(new Option(format(s.date)+' · '+c.rite+' · '+s.feast+' · '+s.name))
    jump.onchange=()=>{
      const item=schedule[jump.selectedIndex-1]
      if(!item)return
      state.calendar=item.i
      state.selected=item.j
      state.date=''
      draw()
      content.querySelector<HTMLSelectElement>('select[aria-label="Feast and service"]')?.focus()
    }
    function drawWheel(year:string) {
    if(shownYear===year)return
    shownYear=year
    wheel.replaceChildren(tag('strong',year))
    wheel.classList.remove('crowded')
    const centres:{x:number,y:number}[]=[]
    for (const [i,s] of use.services.entries()) {
      if(!s.date.startsWith(year+'-'))continue
      const angle=(Date.parse(s.date)-Date.parse(year+'-01-01'))/(Date.parse((Number(year)+1)+'-01-01')-Date.parse(year+'-01-01'))*2*Math.PI
      const b=action(String(i+1),()=>{
        date.value=s.date
        state.date=s.date
        state.selected=services(data.calendar,state.calendar,s.date).indexOf(s)
        render()
        results.querySelector('select')?.focus()
      })
      // Keep the date angle. Near neighbours, including December/January,
      // use the inner ring. Switch to a list if both rings are occupied.
      const point=(r:number)=>({x:50+r*Math.sin(angle),y:50-r*Math.cos(angle)})
      const centre=[point(39),point(19)].find(p=>centres.every(q=>Math.hypot(p.x-q.x,p.y-q.y)>=19))
      if(centre){
        centres.push(centre)
        b.style.left=centre.x+'%'
        b.style.top=centre.y+'%'
      }else wheel.classList.add('crowded')
      b.title=format(s.date)+' · '+s.feast+' · '+s.name
      b.setAttribute('aria-label',(i+1)+' · '+b.title)
      wheel.append(b)
    }
    }
    content.append(tag('p','Selected services and passages only. Dates follow each published calendar.'),
      ...(published?[feastComparison(data)]:[]),jump,pick,tag('p',use.basis+' · '+use.cycle),
      wheel,tag('small','Numbers follow the service list. On the wheel, dates run clockwise from January at the top.'),
      row(date,action('Today',()=>{date.value=today();filter()}),action('Show all dates',()=>{date.value='';filter()})),results)
    function render() {
      const entries=services(data.calendar,state.calendar,state.date)
      results.replaceChildren()
      const summary=tag('p',entries.length?entries.length+' selected services':'No entry for this date in the selection. Check the source calendar.')
      summary.setAttribute('role','status')
      results.append(summary)
      if (!entries.length) {
        drawWheel(state.date.slice(0,4))
        if (published && state.date) {
          const day=state.date.replaceAll('-','/')
          results.append(tag('h3','Check a church calendar'),
            tag('p','These links open online. Choose the date and service on the source site.'),
            row(external('Roman Rite · England and Wales','https://www.liturgyoffice.org.uk/Calendar/'),
              external('Church of England · Daily Prayer','https://www.churchofengland.org/prayer-and-reflection/services-daily-prayer'),
              external('Orthodox Church in America · '+format(state.date),'https://www.oca.org/readings/daily/'+day)))
        }
        return
      }
      const list=select('Feast and service')
      entries.forEach((s,i)=>list.add(new Option((use.services.indexOf(s)+1)+' · '+format(s.date)+' · '+s.feast+' · '+s.name,String(i))))
      list.selectedIndex=state.selected
      const detail=tag('article')
      results.append(list,detail)
      list.onchange=()=>{state.selected=list.selectedIndex;display()}
      function display() {
        const s=entries[state.selected]!
        drawWheel(s.date.slice(0,4))
        detail.replaceChildren(tag('small',use.rite+' · '+use.jurisdiction+' · '+s.type+' · '+format(s.date)),tag('h3',s.feast+' · '+s.name),
          external('Source calendar and readings',s.url),
          tag('p','Compare in '+data.editionName+'. Each button opens one continuous range. The wording may differ from the liturgical edition.'))
        const key=published?serviceKey(data,state.calendar,use.services.indexOf(s)):undefined
        if(key){
          const link=tag('a','Link to this service')
          link.href='?year&service='+encodeURIComponent(key)
          detail.append(row(link))
        }
        if(s.id){
          const link=tag('a','View this observance in Cosmos')
          link.href='?view=connections&id='+encodeURIComponent(s.id)
          detail.append(link)
        }
        for (const p of s.passages) {
          detail.append(tag('strong',p.role),row(...p.links.map(l=>open?action(l.label,()=>open(l.hash,key)):
            external(l.label,readerURL+l.hash))))
        }
      }
      display()
    }
    render()
  }
  function texts() {
    const t=data.texts[state.book]
    if (t) {
      const back=()=>change('texts')
      content.append(action('All texts',back),tag('p',t.credit),tag('h3',t.title))
      const details=tag('details')
      details.append(tag('summary','Source and comparison'),tag('p','Ante-Nicene Fathers · volume '+t.volume+' · section '+t.section),
        external('Comparison volume','https://ccel.org/ccel/s/schaff/anf0'+t.volume+'.xml#'+t.section),
        t.scores?tag('p','Matching seven-word sequences in the transcription and the comparison section respectively · '+t.scores.map(n=>(100*n).toFixed(1)+'%').join(' / ')):tag('p','Historical English translation. See Sources and scope.'))
      for (const link of t.links) details.append(row(external(link.path,link.url)))
      const jump=select('Jump to a paragraph')
      jump.add(new Option('Jump to a paragraph',''))
      const body=tag('div')
      body.className='hist-text'
      t.lines.forEach((line,i)=>{
        const p=tag(/^Chapter /i.test(line) && line.length<200?'h3':'p')
        const k=state.query?line.toLowerCase().indexOf(state.query):-1
        if (k>=0) p.append(line.slice(0,k),tag('mark',line.slice(k,k+state.query.length)),line.slice(k+state.query.length))
        else p.textContent=line
        jump.add(new Option((i+1)+' · '+line.slice(0,60),String(i)))
        body.append(p)
      })
      function move(p:HTMLElement) {p.tabIndex=-1;p.focus({preventScroll:true});p.scrollIntoView({block:'start'})}
      jump.onchange=()=>{if (jump.value) move(body.children[Number(jump.value)] as HTMLElement)}
      content.append(details,jump)
      const mark=body.querySelector('mark')
      if (mark) content.append(action('First matching paragraph',()=>move(mark.parentElement!)))
      content.append(body,action('All texts',back))
      return
    }
    const query=tag('input')
    query.type='search'
    query.placeholder='Find an author, work or phrase'
    query.setAttribute('aria-label',query.placeholder)
    query.value=state.query
    const results=tag('div')
    content.append(tag('p','Historical English translations. Read the source notes before judging an attribution.'),row(query),results)
    function render() {
      state.query=query.value.toLowerCase().trim()
      const status=tag('p')
      status.setAttribute('role','status')
      results.replaceChildren(status)
      data.texts.forEach((item,i)=>{
        if (![item.title,item.credit,...item.lines].some(line=>line.toLowerCase().includes(state.query))) return
        const card=tag('article')
        card.append(tag('p',item.credit),action(item.title,()=>{state.book=i;draw()}))
        results.append(card)
      })
      status.textContent=(results.childElementCount-1)+' of '+data.texts.length+' entries'
    }
    if (released() && !data.texts.some(t=>t.scores)) content.append(action('Download these texts for offline reading',()=>{
      const text=['Apostolic Fathers · Historical Christian Faith Writings Database · public domain',
        'Ante-Nicene Fathers, ed. Roberts and Donaldson, revised by A. Cleveland Coxe. Historical translations. Notes omitted. Shorter Ignatian letters only. Attributions may be disputed.',
        ...data.texts.flatMap(t=>[t.title,t.credit,'ANF '+t.volume+' · '+t.section,...t.links.map(l=>l.url),...t.lines])]
      const a=tag('a')
      a.href=URL.createObjectURL(new Blob([text.join('\n\n')],{type:'text/plain;charset=utf-8'}))
      a.download='Empyreum-Apostolic-Fathers.txt'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    }))
    query.oninput=render
    render()
  }
  function notes() {
    content.append(tag('h3','Apostolic Fathers · H19'),tag('p','The selection includes seven letters of St Ignatius in the shorter form printed in Ante-Nicene Fathers. Longer and Syriac forms are outside this selection. The martyrdoms are accounts about their subjects. St Papias survives here in fragments. The Shepherd is one work in three books. Historical editions can have gaps, disputed endings and editorial headings.'),
      tag('p','Historical Christian Faith describes its Writings Database texts as public domain. These English witnesses were screened against Ante-Nicene Fathers, edited by Alexander Roberts and James Donaldson, American edition revised by A. Cleveland Coxe. Volumes I, II and VII are represented. CCEL XML serves for comparison. Notes, introductory material and modern date claims are omitted. Matching vocabulary does not establish authorship or completeness.'),
      external('Source repository','https://github.com/HistoricalChristianFaith/Writings-Database'),
      tag('h3','Liturgical Year · I08'),tag('p','Review the published dates, services and references for each local use. Compare the two dates for Easter and the alternatives for Christmas. The short Roman Gospel skips verses 6–8. This selection links to WEB British for study and includes no copied lectionary prose or calendar calculations.'),
      tag('p','These selections cover only the listed texts and services.'))
  }
  draw()
}

export function reviewPanel(open:(hash:string)=>void,back:HTMLButtonElement) {
  let state=initial()
  let origin:{key:string,hash:string,target:{calendar:number,selected:number}}|undefined
  function remember(data:Packet,key:string,hash:string){
    const target=serviceTarget(data,key,hash)
    if(!target)return false
    origin={key,hash,target}
    back.hidden=false
    return true
  }
  let direct=new URLSearchParams(location.search).get('service')
  let packet:Packet|undefined
  function show(root:HTMLElement,target?:{calendar:number,selected:number}) {
    if(target)direct=null
    if (target) state={...initial(),...target}
    const host=tag('div')
    root.replaceChildren(host)
    if (packet) {
      root.prepend(action('Remove review file',()=>{packet=undefined;state=initial();back.hidden=true;show(root)}))
      supplement(host,packet,state,hash=>{back.hidden=false;open(hash)})
      return
    }
    if (released()) {
      host.textContent='Opening the verified selection…'
      void early().then(data=>{
        if (!host.isConnected) return
        const linked=!!direct||!!target
        if(direct){
          const target=serviceTarget(data,direct)
          if(!target){
            host.replaceChildren(tag('p','This service is unavailable in the published selection.'),
              action('Browse calendar',()=>{direct=null;show(root)}))
            return
          }
          state={...initial(),...target}
          direct=null
        }
        supplement(host,data,state,(hash,key)=>{
          if(key)remember(data,key,hash)
          open(hash)
        },true)
        const service=linked && host.querySelector<HTMLElement>('article h3')
        if(service){
          const entry=service.closest('article')!
          entry.tabIndex=-1
          entry.focus({preventScroll:true})
          entry.scrollIntoView({block:'start'})
        }
      }).catch(()=>{
        if (host.isConnected) host.replaceChildren(tag('p','Selection unavailable.'),action('Retry',()=>show(root)))
      })
      return
    }
    const input=tag('input')
    input.type='file'
    input.accept='.html'
    input.setAttribute('aria-label','Choose the review file')
    const status=tag('p')
    status.setAttribute('role','status')
    host.append(tag('p','Open Empyreum-Review.html to explore the proposed calendar and writings in this tab. The file stays on this device.'),input,status)
    input.onchange=async()=>{
      const file=input.files?.[0]
      if (!file) return
      input.disabled=true
      try {
        if (file.size>2*1024*1024) throw Error()
        const text=await file.text()
        const marker='<script type="application/json" id="supplement">'
        const a=text.indexOf(marker),b=text.indexOf('</script>',a+marker.length)
        if (a<0 || b<0) throw Error()
        const checked=await verifyReview(text.slice(a+marker.length,b))
        if (!host.isConnected || !host.closest('dialog[open]')) return
        packet=checked
        show(root)
      } catch {
        status.textContent='Could not verify this file. Choose the original review copy.'
        input.disabled=false
        input.value=''
      }
    }
  }
  return Object.assign(show,{remember,origin:()=>origin,today:(root:HTMLElement)=>{
    direct=null
    state={...initial(),calendar:state.calendar,date:today()}
    show(root)
  }})
}
