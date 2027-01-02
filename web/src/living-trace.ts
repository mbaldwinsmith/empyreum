import examples from './reading-examples.v1.json'
import {tag,action,external} from './guide'
import {showExcerpt} from './excerpts'
import {fold} from './discover'
import type {graph,Star,Path} from './living-model'

// Normalise only the search key, preserving each source's printed range.
export function traceKey(value:string){
  return fold(value).replace(/(\d)\s*[-‐‑‒–—−]\s*(?=\d)/g,'$1–')
}

const marks:Record<string,string>={
  'Direct citation':'❝','Quotation in reception':'❝',Allusion:'≈',Typology:'◇',
  'Editorial pairing':'∷','Editorial comparison':'∷','Patristic reading':'✧',
}
export function badge(star:Star){
  const label=star.category??star.layer
  const b=tag('small',label)
  b.className='lcBadge'
  b.dataset.mark=marks[label]??'✦'
  return b
}
export function lineKind(why:string){
  if(why.includes('shared verse'))return 'overlap'
  if(why==='Editorial link'||why==='Links here')return 'editorial'
  return 'passage'
}

// A compact overview of the same route as the labelled, keyboard-operable list.
function constellation(path:Path[]){
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg')
  svg.setAttribute('viewBox','0 0 540 70')
  svg.setAttribute('aria-hidden','true')
  const points=path.map((edge,i)=>{
    const group=document.createElementNS(ns,'g')
    const x=30+i*480/(path.length-1),y=35+17*Math.sin(i*2.4+.6)
    const gap=480/(path.length-1)
    if(i){
      const line=document.createElementNS(ns,'line')
      line.setAttribute('x1',String(x-gap))
      line.setAttribute('y1',String(35+17*Math.sin((i-1)*2.4+.6)))
      line.setAttribute('x2',String(x))
      line.setAttribute('y2',String(y))
      line.setAttribute('stroke-dasharray',({editorial:'6 4',passage:'none',overlap:'1 4'})[lineKind(edge.why)])
      group.append(line)
    }
    const star=document.createElementNS(ns,'path')
    star.setAttribute('d','M0 -9 Q1 -1 9 0 Q1 1 0 9 Q-1 1 -9 0 Q-1 -1 0 -9')
    star.setAttribute('transform','translate('+x+' '+y+')')
    const halo=document.createElementNS(ns,'circle')
    halo.setAttribute('cx',String(x));halo.setAttribute('cy',String(y));halo.setAttribute('r','13')
    group.append(star,halo)
    svg.append(group)
    return group
  })
  return {svg,highlight:(i:number)=>points.forEach((g,n)=>{
    g.classList.toggle('lit',n<=i)
    g.classList.toggle('now',n===i)
  })}
}

export function traceView(dialog:HTMLDialogElement,model:ReturnType<typeof graph>,origin:Star|undefined,
  trigger:HTMLButtonElement,move:(star:Star)=>void,warning:string){
  const scroll=dialog.scrollTop,original=Array.from(dialog.childNodes)
  const top=tag('div'),body=tag('div')
  top.className='lcTraceTop'
  body.className='lcTrace'
  const cancel=dialog.oncancel
  function leave(){
    dialog.oncancel=cancel
    dialog.replaceChildren(...original)
    dialog.scrollTop=scroll
    trigger.focus({preventScroll:true})
  }
  dialog.oncancel=e=>{e.preventDefault();leave()}
  top.append(action('← Return',leave),tag('strong','Trace a connection'))
  dialog.replaceChildren(top,body)
  const all=[...model.stars.values()]
  let shared=false
  const jump=action('Source',()=>{
    const link=body.querySelector<HTMLAnchorElement>('.lcEvidence > a')
    link?.focus({preventScroll:true})
    link?.scrollIntoView({block:'center'})
  })
  jump.hidden=true
  top.append(jump)
  function choose(start?:Star,term=''){
    jump.hidden=true
    const title=tag('h2',start?'Where would you like to go?':'Choose a starting star')
    const q=tag('input'),results=tag('div'),status=tag('small')
    status.role='status'
    results.className='lcChoices'
    q.type='search';q.placeholder='Find a verse, topic or writer'
    q.setAttribute('aria-label',start?'Destination':'Starting star')
    q.value=term
    body.replaceChildren(title)
    if(start){
      const change=action('Change start',()=>choose())
      body.append(tag('p','From · '+start.name),change)
    }
    body.append(tag('p','Follow listed passages and editorial links. Each step keeps its source. A path does not imply agreement.'))
    if(!start){
      const suggestions=tag('div')
      suggestions.className='lcExamples'
      for(const example of examples){
        const via=model.stars.get(example.id)
        if(!via)continue
        const passages=model.nearby(via,false).filter(p=>p.why==='Listed passage')
        const first=passages[0]?.star
        if(!first)continue
        const link=model.nearby(first,false).find(p=>p.star===via)
        if(!link)continue
        const path=[{star:first,why:'Start'},link,...passages.slice(1,2)]
        suggestions.append(action(example.title,()=>show(path,'')))
      }
      if(suggestions.childElementCount)body.append(tag('small','Try a guided path'),suggestions)
    }
    if(warning)body.append(tag('p',warning))
    const toggle=action('',()=>{shared=!shared;refresh()})
    if(start)body.append(toggle)
    body.append(q,status,results)
    const routes=new Map<string,Path[]>()
    function refresh(){
      toggle.textContent=shared?'Shared verses included':'Include shared verses'
      toggle.setAttribute('aria-pressed',String(shared))
      if(start){
        const trace=model.routes(start,shared)
        for(const {star} of index)routes.set(star.id,trace(star))
      }
      search()
    }
    const index=all.filter(s=>s!==start).map(star=>({star,name:traceKey(star.name),text:traceKey(star.name+' '+star.kind)}))
    function search(){
      const key=traceKey(q.value),tokens=key.split(/\s+/)
      const rows=index.filter(r=>tokens.every(t=>r.text.includes(t)))
      const rank=(name:string)=>name===key?0:name.startsWith(key)?1:name.includes(key)?2:3
      if(key)rows.sort((a,b)=>rank(a.name)-rank(b.name))
      else if(start)rows.sort((a,b)=>Number(!!routes.get(b.star.id)?.length)-Number(!!routes.get(a.star.id)?.length))
      status.textContent=rows.length?rows.length+' matches':'No matches. Try a shorter name.'
      results.replaceChildren()
      let offset=0
      function more(){
        const batch=rows.slice(offset,offset+10)
        const buttons=batch.map(({star})=>{
          const path=routes.get(star.id)
          const button=action('',()=>{
            if(!start)choose(star)
            else if(path?.length)show(path,q.value)
          })
          button.append(badge(star),tag('strong',star.name))
          if(path){
            button.disabled=!path.length
            button.append(tag('small',path.length?(path.length-1)+(path.length===2?' link':' links'):'No path in this selection'))
          }
          return button
        })
        results.append(...buttons)
        if(offset)buttons[0]?.focus()
        offset+=batch.length
        if(offset<rows.length){
          const next=action('Show more',()=>{next.remove();more()})
          results.append(next)
        }
      }
      more()
    }
    q.oninput=search
    refresh()
    dialog.scrollTop=0
    if(q.getBoundingClientRect().bottom<=dialog.getBoundingClientRect().bottom)q.focus({preventScroll:true})
    else {title.tabIndex=-1;title.focus({preventScroll:true})}
  }
  function show(path:Path[],term:string){
    const track=tag('ol'),story=tag('div'),rail=tag('div'),layout=tag('div')
    layout.className='lcRoute'
    track.className='lcTrack'
    story.className='lcEvidence'
    rail.className='lcRail'
    const count=tag('span')
    count.role='status'
    const prev=action('Previous',()=>select(index-1)),next=action('Next',()=>select(index+1))
    let index=0
    rail.append(prev,count,next)
    const buttons=path.map(({star,why},i)=>{
      const row=tag('li'),b=action('',()=>select(i))
      row.dataset.line=lineKind(why)
      if(i)row.append(tag('small',why))
      b.append(tag('b',String(i+1)),tag('span',star.name))
      row.append(b);track.append(row)
      return b
    })
    track.setAttribute('aria-label','Complete path')
    layout.append(track,story)
    const chart=constellation(path),sky=tag('div')
    sky.className='lcPathSky'
    sky.append(tag('span',path[0]!.star.name),chart.svg,tag('span',path.at(-1)!.star.name))
    body.replaceChildren(action('Change destination',()=>choose(path[0]!.star,term)),sky,rail,layout)
    function select(i:number){
      index=i
      chart.highlight(i)
      const {star,why}=path[i]!
      prev.disabled=i===0;next.disabled=i===path.length-1
      count.textContent='Star '+(i+1)+' of '+path.length
      count.setAttribute('aria-label',count.textContent+' · '+star.name)
      buttons.forEach((b,n)=>{
        if(i===n)b.setAttribute('aria-current','step')
        else b.removeAttribute('aria-current')
        b.parentElement!.classList.toggle('lit',n<=i)
      })
      const title=tag('h2',star.name)
      title.tabIndex=-1
      story.replaceChildren(badge(star),title)
      if(i){
        const from=path[i-1]!.star
        story.append(tag('small',from.name+' → '+why))
        if(lineKind(why)==='overlap'){
          const ids=new Set(from.segments.filter(v=>star.segments.includes(v)))
          // A range is itself the source passage and has no listed children.
          const labels=[from,star].map(s=>s.id.startsWith('range/')?s.name:
            model.nearby(s,false).filter(p=>p.why==='Listed passage'&&p.star.segments.some(v=>ids.has(v)))
              .map(p=>p.star.name).join(', '))
          story.append(tag('p','Overlap only · '+labels.join(' / ')+'. Shared verses do not establish quotation or agreement.'))
        }
      }
      if(star.excerptKey)showExcerpt(story,star.excerptKey)
      story.append(...star.body.map(s=>tag('p',s)),...star.links.map(([label,url])=>external(label,url)))
      jump.hidden=!star.links.length
      if(star.links.length)story.append(tag('small','Sources open in a new tab.'))
      story.append(action('Explore this star',()=>{leave();move(star)}))
      dialog.scrollTop=0
      const box=dialog.getBoundingClientRect(),heading=title.getBoundingClientRect()
      if(heading.bottom>box.bottom-12){
        const inset=getComputedStyle(top).position==='sticky'?top.offsetHeight:0
        dialog.scrollTop=Math.max(0,heading.top-box.top-inset-20)
        title.focus({preventScroll:true})
      }else if(!body.contains(document.activeElement)||document.activeElement?.matches(':disabled')){
        title.focus({preventScroll:true})
      }
      // Text size or orientation can change while a reader is viewing evidence.
      story.append(action('Back to steps',()=>{
        const inset=getComputedStyle(top).position==='sticky'?top.offsetHeight:0
        dialog.scrollTop=Math.max(0,rail.getBoundingClientRect().top-dialog.getBoundingClientRect().top+dialog.scrollTop-inset-8)
        const control=next.disabled?prev:next
        control.focus({preventScroll:true})
      }))
      const b=buttons[i]!
      track.scrollTop=b.parentElement!.offsetTop+b.offsetTop-(track.clientHeight-b.offsetHeight)/2
    }
    select(0)
  }
  choose(origin)
}
