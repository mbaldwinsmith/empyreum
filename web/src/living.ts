import {livingCamera} from './living-camera'
import {figureView,pins,type FigureAccess} from './figure-view'
import type {Person} from './figures'
import {graph,layers,type Star,type Path} from './living-model'
import {catalogue} from './connections'
import {readings} from './concordance'
import {tag,action,external,select} from './guide'
import {showExcerpt,excerpt} from './excerpts'
import type {Archive} from './history'
import {badge,lineKind,traceView,traceKey} from './living-trace'
import './living.css'

type State={id:string,filter:string,term:string,page:number,relation:string}
const fresh=(id=''):State=>({id,filter:'',term:'',page:0,relation:''})
export function living(opener:HTMLButtonElement,access:FigureAccess|undefined,directory:((signal:AbortSignal)=>Promise<Archive>)|undefined,read:(hash:string,resume:()=>void)=>void){
  const dialog=tag('dialog')
  dialog.id='living'
  dialog.setAttribute('aria-label','Living Cosmos')
  document.body.append(dialog)
  let current=fresh(),list=false
  const trail:State[]=[]
  let model:ReturnType<typeof graph>|undefined
  // Reuse search strings across pagination and keystrokes. A reloaded graph
  // has new star objects, so inaccessible witnesses cannot linger in results.
  const searchText=new WeakMap<Star,string>()
  function searchable(star:Star){
    const saved=searchText.get(star)
    if(saved!==undefined)return saved
    const quote=star.excerptKey?excerpt(star.excerptKey):undefined
    const text=traceKey([star.name,star.kind,...star.body,quote?.text,quote?.speaker].join(' '))
    searchText.set(star,text)
    return text
  }
  let warning=''
  let request:AbortController|undefined
  let trigger:HTMLElement=opener
  dialog.onclose=()=>{
    request?.abort()
    if(dialog.open||document.querySelector('main')?.inert)return
    const target=[trigger,document.getElementById('readStar'),document.getElementById('menu')].find(el=>el&&el!==document.body&&el.getClientRects().length)
    target?.focus()
    target?.scrollIntoView({block:'nearest'})
  }
  // Escape backs out of a card before leaving the whole map.
  dialog.addEventListener('cancel',event=>{
    const back=dialog.querySelector<HTMLButtonElement>('.lcStory [data-return-card]')
    if(back){event.preventDefault();back.click()}
  })
  const close=()=>dialog.close()
  const home=()=>{trail.length=0;current=fresh();draw()}
  const figures=access?figureView(dialog,access,()=>{figures?.stop();void browse()},()=>{trigger=document.getElementById('readStar')!;access.map();dialog.close()}):undefined
  function enter(){
    if(dialog.open)return
    trigger=document.activeElement instanceof HTMLElement?document.activeElement:opener
    dialog.showModal()
  }
  function person(p:Person,preview=false){
    enter()
    figures?.open(p,0,0,preview)
  }
  function directoryView(q=''){
    enter()
    figures?.directory(q)
  }
  opener.onclick=()=>{
    const p=access?.selected()
    if(p)return person(p)
    void browse()
  }
  async function browse(){
    if(!dialog.open)trigger=document.activeElement?.id==='quickCosmos'?document.activeElement as HTMLElement:opener
    dialog.replaceChildren(tag('p','Gathering the constellations…'),action('Close',close))
    if(!dialog.open)dialog.showModal()
    if(!model||warning){
      request=new AbortController()
      const {signal}=request
      const [data,rows]=await Promise.all([directory?.(signal).catch(()=>undefined),readings().catch(()=>undefined)])
      if(signal.aborted||!dialog.open)return
      model=graph(catalogue(),rows??[],data)
      warning=(!data||!rows?.length||model.missing)?'Some Catena readings are unavailable. Close and reopen to retry.':''
      if(!model.stars.has(current.id)&&current.id)current=fresh()
    }
    draw()
  }
  function move(star:Star){
    trail.push(current)
    current=fresh(star.id)
    draw()
  }
  function draw(){
    const {stars,nearby}=model!
    const here=stars.get(current.id)
    const top=tag('div'),grid=tag('div'),sky=tag('section'),detail=tag('section')
    top.className='lcTop';grid.className='lcGrid';sky.className='lcSky';detail.className='lcStory'
    dialog.classList.toggle('overview',!here)
    const back=action('← Back',()=>{current=trail.pop()!;draw()})
    back.disabled=!trail.length
    const prev=trail.slice(-2).map(s=>stars.get(s.id)?.name??'Cosmos').join(' › ')
    const crumbs=tag('small',prev||'Empyreum')
    crumbs.title=prev
    top.append(action('✦ Living Cosmos',home),back,crumbs,action(list?'Star map':'Text list',()=>{list=!list;draw()}),action('Close',close))
    top.classList.add('lcTopics')
    const position=tag('div'),location=tag('span')
    position.className='lcPosition'
    const trace=action('Trace a connection',()=>traceView(dialog,model!,here,trace,move,warning))
    position.append(location,trace)
    const heading=tag('h2',here?.name??'Living Cosmos')
    heading.tabIndex=-1
    detail.append(tag('small',here?.kind??'Scripture & Tradition'),heading)
    if(here){
      const jump=action('Explore links ↓',()=>query.focus())
      detail.append(jump)
      if(here.excerptKey)showExcerpt(detail,here.excerptKey)
    }
    for(const line of here?.body??['Choose a star to explore connections between Scripture, writers and feasts.']){
      detail.append(tag('p',line))
    }
    for(const [name,url] of here?.links??[])detail.append(external(name,url))
    if(here?.links.length)detail.append(tag('small','Links open in a new tab.'))
    if(here&&trail.length){
      const from=stars.get(trail.at(-1)!.id)
      if(from){
        const edge=nearby(from).find(x=>x.star.id===here.id)
        if(edge){
          const shared=from.segments.filter(v=>here.segments.includes(v))
          const names=nearby(here).filter(p=>p.why==='Listed passage'&&p.star.segments.some(v=>shared.includes(v))).map(p=>p.star.name)
          const label=edge.why+(names.length?' · '+names.join(', '):'')
          detail.insertBefore(tag('small',from.name+' → '+label+(edge.why.includes('shared verse')?' · Overlap only. The readings may differ.':'')),heading)
        }
      }
    }
    if(warning)detail.append(tag('p',warning))
    const controls=tag('div'),query=tag('input'),layer=select('Layer'),relation=select('Relationship')
    controls.className='lcControls'
    query.type='search';query.placeholder=here?'Search these links':'Verse, topic or writer'
    query.setAttribute('aria-label',query.placeholder);query.value=current.term
    const paths:Path[]=here?nearby(here):Array.from(stars.values(),star=>({star,why:star.kind}))
    layer.add(new Option('All layers',''))
    for(const name of layers){
      const n=paths.filter(x=>x.star.layer===name).length
      if(n)layer.add(new Option(name+' · '+n,name))
    }
    layer.value=current.filter
    relation.add(new Option('All links',''))
    const category=(why:string)=>why.includes('shared verse')?'Shared verses':why
    if(here)for(const name of new Set(paths.map(x=>category(x.why))))relation.add(new Option(name,name))
    relation.value=current.relation
    controls.append(query,layer)
    if(here)controls.append(relation)
    const peoplePins=tag('div')
    peoplePins.className='figurePins'
    if(figures&&!here){
      controls.append(action('Figures',()=>directoryView()))
      const selected=access?.selected()
      if(selected)controls.append(action('← '+selected.name,()=>person(selected)))
    }
    const scene=tag('div'),foot=tag('div'),count=tag('span')
    count.role='status';foot.className='lcFoot'
    const earlier=action('Previous',()=>{current.page--;render();if(earlier.disabled)later.focus()})
    const later=action('Next',()=>{current.page++;render();if(later.disabled)earlier.focus()})
    foot.append(earlier,count,later)
    const key=tag('details')
    key.className='lcKey'
    key.append(tag('summary','Reading the stars'),tag('p','❝ Citation or quotation · ≈ Allusion · ◇ Typology · ∷ Editorial pairing or comparison · ✧ Patristic reading. A symbol describes the record, not every link to it.'),
      tag('p','Solid lines point to or from listed passages. Dashed lines show editorial links. Dots indicate shared verses only. Select a star to check the source.'))
    sky.append(controls,peoplePins,scene,foot,key)
    grid.append(detail,sky)
    dialog.replaceChildren(top,position,grid)
    const original=Array.from(detail.childNodes)
    function inspect(star:Star,card:HTMLButtonElement){
      const passage=star.links.find(([,url])=>url.startsWith('#v1/'))
      if(passage){
        const scroll=dialog.scrollTop
        close()
        read(passage[1],()=>{
          enter()
          dialog.scrollTop=scroll
          card.focus({preventScroll:true})
        })
        return
      }
      const title=tag('h2',star.name)
      title.tabIndex=-1
      const backToCard=action('← Map',()=>{detail.replaceChildren(...original);card.focus()})
      backToCard.dataset.returnCard=''
      detail.replaceChildren(tag('small',star.kind),title,
        action('Switch to this star',()=>move(star)),
        backToCard)
      if(star.excerptKey)showExcerpt(detail,star.excerptKey)
      detail.append(...star.body.map(line=>tag('p',line)),...star.links.map(([name,url])=>external(name,url)))
      title.focus()
    }
    const pageSize=8
    let clearCamera:(()=>void)|undefined
    function render(){
      clearCamera?.();clearCamera=undefined
      detail.replaceChildren(...original)
      if(figures&&!here&&(!current.filter||current.filter==='Figures & places'))pins(peoplePins,current.term,person,directoryView)
      else peoplePins.replaceChildren()
      const term=traceKey(current.term)
      const tokens=term.split(/\s+/)
      const matches=(star:Star)=>{
        if(!term)return true
        const text=searchable(star)
        return tokens.every(t=>text.includes(t))
      }
      let results=paths.filter(({star,why})=>(!current.filter||star.layer===current.filter)&&
        (!current.relation||category(why)===current.relation)&&
        matches(star))
      if(!here&&!current.term&&!current.filter){
        const first=layers.map(layer=>results.find(x=>x.star.layer===layer)).filter((x):x is Path=>!!x)
        results=[...first,...results.filter(x=>!first.includes(x))]
      }
      if(term)results.sort((a,b)=>Number(traceKey(b.star.name).includes(term))-Number(traceKey(a.star.name).includes(term)))
      const total=results.length
      current.page=Math.min(current.page,Math.max(0,Math.ceil(total/pageSize)-1))
      const start=current.page*pageSize
      earlier.disabled=!start;later.disabled=start+pageSize>=total
      count.textContent=total?(start+1)+'–'+Math.min(start+pageSize,total)+' of '+total:'No matches'
      location.textContent=[here?.layer??'Cosmos',here?.name,current.filter,current.relation,list?'List':'Map'].filter(Boolean).join(' › ')
      location.title=location.textContent
      scene.className=list?'lcList':'lcMap'
      scene.replaceChildren()
      if(!total){
        scene.className='lcList'
        scene.append(tag('p',paths.length?'No matching stars. Clear a filter or try another word.':'No other stars in this selection.'),
          action('Explore all',home))
        return
      }
      const shown=results.slice(start,start+pageSize)
      const mid=tag('div')
      mid.setAttribute('aria-hidden','true')
      mid.className='lcSun'
      mid.append(tag('b','✦'),tag('span',here?.name??'Cosmos'))
      if(!list)scene.append(mid)
      const order=[0,4,2,6,1,5,3,7]
      shown.forEach(({star,why},i)=>{
        const b=action('',()=>move(star))
        b.className='lcStar'
        b.style.setProperty('--tone',['#ffda85','#ffa997','#b9e6ae','#d6b6ff','#92dfff','#ffc2dc'][layers.indexOf(star.layer)]!)
        const title=tag('strong',star.name)
        b.title=star.name+' · '+why
        const caption=here?why:star.category?star.layer:why.split(' · ').at(-1)!
        const type=badge(star)
        type.title=star.layer
        b.setAttribute('aria-label',[star.name,star.layer,star.category,why].filter(Boolean).join(' · '))
        b.append(type,title,tag('span',!here&&!list&&star.layer==='Living Catena'?'Reviewed comparison':caption))
        if(!list){
          const pos=shown.length===8?i:order[i]!
          const [x,y]=[[50,10],[82,21],[82,50],[82,79],[50,90],[18,79],[18,50],[18,21]][pos]! as [number,number]
          b.style.left=x+'%';b.style.top=y+'%'
          const ray=tag('i')
          ray.className='lcRay'
          ray.dataset.line=lineKind(why)
          ray.style.width=Math.hypot(x-50,y-50)+'%'
          ray.style.transform='rotate('+Math.atan2(y-50,x-50)+'rad)'
          if(here)scene.append(ray)
        }
        scene.append(b)
      })
      if(!list)clearCamera=livingCamera(scene,shown,access?.scripture,i=>move(shown[i]!.star),
        i=>inspect(shown[i]!.star,scene.querySelectorAll<HTMLButtonElement>('.lcStar')[i]!))
    }
    query.oninput=layer.onchange=relation.onchange=()=>{
      current={...current,term:query.value,filter:layer.value,relation:relation.value,page:0}
      render()
    }
    render()
    dialog.scrollTop=0
    heading.focus({preventScroll:true})
  }
  return {person,directoryView,resume:(fn:()=>void)=>{enter();fn()}}
}
