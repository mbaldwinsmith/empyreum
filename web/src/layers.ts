import { subjects, type Edge } from './cosmos'
import { action, tag, witness, type Guide, type Card } from './guide'
import { correction } from './correction'
import type { Scripture } from './scripture'
import type { Reader } from './reader'

type Topic={id:string,label:string,kind:keyof typeof subjects,layer:string,card?:Card,refs:Reading[]}
type Reading={hash:string,label:string,detail:string,credit:string}
export type SkyData={stars:Map<string,{id:string,label:string,colour?:string}>,edges:Edge[]}
type Line=Edge & {caption:string,reading:Reading}

export function topics(g:Guide,s:Scripture) {
  const items:Topic[]=[]
  for (const [id,kind,label,clauses] of g.layers.searches) {
    const layer=kind==='theme'?'phrases':kind==='worship'?'worship':'figures'
    const refs=g.layers.hits[id]!.map(([index,segment,verse,i])=>{
      const item=s.listings[index]!
      const hash=['#v1',item.source.id,item.source.snapshot,'v',segment].join('/')
      return {hash,label:verse+' · '+item.title.split(' · ')[0],
        detail:clauses[i]!.map(term=>'“'+term+'”').join(' and '),credit:item.source.credit}
    })
    items.push({id,kind,label,layer,refs})
  }
  for (const t of g.trails) for (const card of t.cards) {
    const [kind,author,work,,role]=g.layers.cards[card.id]!
    const refs=card.refs.map(([label,ref])=>({hash:'#'+ref,label,detail:role,credit:author+' · '+work}))
    items.push({id:card.id,kind,card,refs,layer:kind==='fathers'?'fathers':'tradition',label:card.title})
  }
  return items
}

export function matching(items:Topic[],layer:string,query:string) {
  const term=query.trim().toLowerCase()
  return items.filter(t=>(t.layer===layer || (layer==='tradition' && t.card)) &&
    [t.label,...t.refs.flatMap(r=>[r.label,r.detail,r.credit])].some(text=>text.toLowerCase().includes(term)))
}

export function reverseTopics(g:Guide,r:Reader) {
  const {verse,end,edition}=r.place
  const ids=new Set(r.chapter.verses.slice(verse??0,verse===null?undefined:(end??verse)+1).map(v=>v.id))
  return g.layers.searches.filter(([key])=>g.layers.hits[key]!.some(([i,id])=>i===edition && ids.has(id)))
}

const el=(id:string)=>document.getElementById(id)!
export function layers(g:Guide,s:Scripture,open:(hash:string)=>void,
  panel:(title:string,trigger:HTMLElement)=>HTMLElement,
  draw:(data:SkyData,id:string)=>void,restore:()=>void) {
  const all=topics(g,s)
  const layer=el('layer') as HTMLSelectElement
  const filter=el('starFilter') as HTMLInputElement
  const list=el('stars') as HTMLSelectElement
  const button=el('readStar') as HTMLButtonElement
  const prev=el('prevLinks') as HTMLButtonElement
  const next=el('nextLinks') as HTMLButtonElement
  const related=el('related')
  let selected:Topic|undefined
  let page=0
  const active=()=>layer.value!=='scripture'
  const caution='Exact terms in the same verse. Check namesakes, speakers and context. Shared words alone cannot establish identity, quotation or liturgical use.'
  function details(trigger:HTMLElement,lines?:Edge[],item=selected) {
    if (!item) return
    const root=panel(item.label,trigger)
    root.append(tag('p',subjects[item.kind][0]+' · '+item.refs.length+' readings'))
    if (item.card) {
      root.append(witness(g,item.card,open))
      return
    }
    root.append(tag('p',caution))
    const readings=lines?.map(e=>(e as Line).reading)??item.refs
    for (const ref of readings) {
      const row=tag('div')
      row.className='sourceRow'
      row.append(tag('small',ref.detail+' · '+ref.credit),action(ref.label,()=>open(ref.hash)),
        correction({id:item.id+'/'+ref.hash.slice(1),revision:ref.hash.split('/')[2]!,claim:item.label+' · '+ref.detail}))
      root.append(row)
    }
  }
  function render(key='',offset=0) {
    const matches=matching(all,layer.value,filter.value)
    selected=matches.find(t=>t.id===key)??matches[0]
    const data:SkyData={stars:new Map(),edges:[]}
    for (const t of matches) {
      const [,colour,shape]=subjects[t.kind]
      data.stars.set(t.id,{id:t.id,label:shape+' '+t.label,colour})
    }
    list.replaceChildren(...matches.map(t=>new Option(t.label,t.id)))
    list.disabled=button.disabled=!selected
    list.value=selected?.id??''
    const item=selected
    const count=item?.refs.length??0
    page=offset
    prev.hidden=next.hidden=count<=8
    prev.disabled=!offset
    next.disabled=offset+8>=count
    prev.onclick=()=>render(item?.id,offset-8)
    next.onclick=()=>render(item?.id,offset+8)
    el('skyEdition').textContent=matches.length+(matches.length===1?' star':' stars')
    el('linkCount').textContent=!item?'No matching stars':(item.card?'Guide':'Text matches')+' · '+
      (count>8?(offset+1)+'–'+Math.min(offset+8,count)+' / ':'')+count
    related.replaceChildren()
    related.hidden=!item
    if (item) {
      for (const ref of item.refs.slice(offset,offset+8)) {
        const label=ref.label
        data.stars.set(ref.hash,{id:ref.hash,label})
        const edge:Line={from:item.id,to:ref.hash,kind:'citation',caption:label,reading:ref}
        const link=action((data.edges.length+1)+' · '+label,()=>details(link,[edge]))
        link.title=ref.detail
        data.edges.push(edge)
        related.append(link)
      }
    }
    draw(data,item?.id??'')
  }
  function switchLayer(id='') {
    filter.value=''
    el('level').hidden=el('direction').hidden=active()
    filter.hidden=!active()
    list.disabled=button.disabled=false
    button.textContent=active()?'Details':'Read →'
    if (!active()) return restore()
    el('bookLinks').hidden=el('retryLinks').hidden=true
    render(id)
  }
  layer.hidden=false
  layer.onchange=()=>switchLayer()
  filter.oninput=()=>render(selected?.id)
  return {active,details,christ:(trigger:HTMLElement)=>details(trigger,undefined,all.find(t=>t.id===g.layers.centre)),redraw:()=>render(selected?.id,page),
    leave:()=>{layer.value='scripture';switchLayer()},
    show:(id:string)=>{
      layer.value=all.find(t=>t.id===id)!.layer
      switchLayer(id)
      list.focus({preventScroll:true})
    },
    choose:(id:string,fromList=false)=>{
      if (id.startsWith('#')) open(id)
      else if (!fromList && id===selected?.id) details(el('space'))
      else render(id)
    }
  }
}
