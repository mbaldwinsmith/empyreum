import {nameQuery} from './saints'
import {arrangement,groupLayout,type Island} from './star-groups'
import {clusterPicker,facets,bookOf} from './clusters'
import {categories,figureGroups,figureLayout,type Reading} from './figure-sky'
import {people,pathHash,available,type Person} from './figures'
import { catalogue, connectionDetail, type Connection } from './connections'
import { writingTopics, type WritingAccess } from './writing-sky'
import type { Archive } from './history'
import { sourceFan, sourceModel, type SourceTopic, type SourceReading } from './source-sky'
import type { MapSource, Reception } from './reception'
import { subjects, type Edge } from './cosmos'
import { action, tag, witness, type Guide, type Card } from './guide'
import { correction } from './correction'
import type { Scripture } from './scripture'
import type { Reader } from './reader'

type Topic={connection?:Connection,id:string,label:string,kind:keyof typeof subjects,layer:string,card?:Card,refs:Reading[]}
export type SkyData={islands?:Island[],accent?:Set<string>,locate?:ReturnType<typeof sourceFan>,stars:Map<string,{id:string,label:string,colour?:string}>,edges:Edge[]}
type Line=Edge & {caption:string,reading:Reading|SourceReading}
export type SourceAccess={figure?:(p:Person,preview?:boolean)=>void,load?:(signal:AbortSignal)=>Promise<Reception>,map?:MapSource,writings?:WritingAccess|undefined}

// A reviewed interpretation is an evidence node. It must never be
// counted as a literal occurrence of a name or bypass its source panel.
export function topics(g:Guide,s:Scripture,records=catalogue()) {
  const items:Topic[]=[]
  for (const [id,kind,label,clauses] of g.layers.searches) {
    const layer=kind==='theme'?'phrases':kind==='worship'?'worship':'figures'
    const refs=g.layers.hits[id]!.map(([index,segment,verse,i])=>{
      const item=s.listings[index]!
      const hash=['#v1',item.source.id,item.source.snapshot,'v',segment].join('/')
      return {hash,label:verse+' · '+item.title.split(' · ')[0],
        detail:clauses[i]!.map(term=>'“'+term+'”').join(' and '),credit:item.source.credit}
    })
    const interpretations:Reading[]=layer==='figures'?records.filter(c=>c.figure===id).map(c=>({
      interpretation:c,hash:c.id,label:c.passages[0]![0],detail:c.category+' · '+c.title,credit:c.citation
    })):[]
    items.push({id,kind,label,layer,refs:[...interpretations,...refs]})
  }
  for (const t of g.trails) for (const card of t.cards) {
    const [kind,author,work,,role]=g.layers.cards[card.id]!
    const refs=card.refs.map(([label,ref])=>({hash:'#'+ref,label,detail:role,credit:author+' · '+work}))
    items.push({id:card.id,kind,card,refs,layer:kind==='fathers'?'fathers':'tradition',label:card.title})
  }
  for (const c of records) {
    const refs=c.passages.map(([label,hash])=>({hash,label,detail:c.category,credit:c.group}))
    items.push({id:c.id,kind:c.kind,layer:'connections',label:c.title,connection:c,refs})
  }
  return items
}

export function matching(items:Topic[],layer:string,query:string) {
  const term=nameQuery(query).toLowerCase()
  return items.filter(t=>(t.layer===layer || (layer==='worship' && t.connection?.category==='Liturgical use') || (layer==='tradition' && t.card) ||
    ((layer==='tradition'||layer==='fathers') && (t.connection?.figure || t.connection?.paragraph) && t.kind==='fathers')) &&
    [t.label,t.connection?.claim??'',t.connection?.category??'',t.connection?.context??'',t.connection?.group??'',t.connection?.citation??'',...t.refs.flatMap(r=>[r.label,r.detail,r.credit])].some(text=>text.toLowerCase().includes(term)))
}

export function reverseTopics(g:Guide,r:Reader) {
  const {verse,end,edition}=r.place
  const ids=new Set(r.chapter.verses.slice(verse??0,verse===null?undefined:(end??verse)+1).map(v=>v.id))
  return g.layers.searches.filter(([key])=>g.layers.hits[key]!.some(([i,id])=>i===edition && ids.has(id)))
}

const el=(id:string)=>document.getElementById(id)!
export function layers(g:Guide,s:Scripture,open:(hash:string)=>void,
  panel:(title:string,trigger:HTMLElement)=>HTMLElement,
  draw:(data:SkyData,id:string)=>void,restore:()=>void,sources?:SourceAccess) {
  const records=catalogue()
  const byId=new Map(records.map(c=>[c.id,c]))
  const all=topics(g,s,records)
  const category=tag('select')
  category.id='figureCategory'
  category.setAttribute('aria-label','Filter figure links')
  const tools=tag('div')
  tools.id='figureFilters'
  tools.hidden=true
  const status=tag('small')
  status.role='status'
  const again=action('Retry links',()=>loadLinks())
  tools.append(category,status,again)
  el('networkTools').before(tools)
  const edition=available(s)
  let pending=false, failed=false
  function loadLinks(){
    if(edition<0||pending||s.editions[edition]!.books.length)return
    pending=true
    failed=false
    again.hidden=true
    status.textContent='Gathering related readings…'
    void s.index(edition,new AbortController().signal).catch(()=>{failed=true}).finally(()=>{
      pending=false
      if(layer.value==='figures')render(selected?.id)
    })
  }
  const register=(p:Person)=>{
    const item=all.find(t=>t.id===p.id)
    const refs=p.paths.map(path=>({label:path.title+' · '+path.label,hash:pathHash(path),detail:'Selected passage',credit:'WEB British'}))
    if(item){
      // Keep existing verse matches available, separately from navigational scenes.
      item.refs=[...refs,...item.refs.filter(r=>r.interpretation||!refs.some(x=>x.hash===r.hash))]
    }else all.push({id:p.id,kind:'persons',layer:'figures',label:p.name,refs})
  }
  if(available(s)>=0)people.forEach(register)
  const layer=el('layer') as HTMLSelectElement
  const filter=el('starFilter') as HTMLInputElement
  const list=el('stars') as HTMLSelectElement
  const button=el('readStar') as HTMLButtonElement
  const related=el('related')
  let selected:Topic|SourceTopic|undefined
  let archive:Archive|undefined
  let model:ReturnType<typeof sourceModel>|undefined
  let loading:AbortController|undefined
  let matches:(Topic|SourceTopic)[]=[]
  let shown:Line[]=[]
  let retry=false
  if (sources?.load && sources.map) layer.append(new Option('Citations','citations'),new Option('Reading room','documents'))
  if (sources?.writings) layer.append(new Option('Full writings','writings'))
  if (all.some(t=>t.connection)) layer.append(new Option('Reviewed connections','connections'))
  const mode=tag('select')
  mode.hidden=true
  mode.setAttribute('aria-label','Connection display')
  mode.add(new Option('Suggested readings',''))
  mode.add(new Option('Related stars','related'))
  for(const value of new Set(all.flatMap(t=>t.connection?[t.connection.category]:[])))
    mode.add(new Option('Only · '+value,value))
  filter.after(mode)
  const trail:string[]=[]
  const back=action('Previous star',()=>{
    const id=trail.pop()
    if(id){filter.value='';search(id)}
    list.focus()
  })
  back.hidden=true
  mode.after(back)
  mode.onchange=()=>{trail.length=0;search(selected?.id)}
  function visit(id:string){
    if(selected && selected.id!==id){
      trail.push(selected.id)
      if(trail.length>50)trail.shift()
    }
    filter.value=''
    search(id)
    list.focus()
  }
  let scope='',figureId=''
  category.onchange=()=>{scope=category.value;render(selected?.id)}
  const active=()=>layer.value!=='scripture'
  const caution='Exact terms in the same verse. Check namesakes, speakers and context. Shared words alone cannot establish identity, quotation or liturgical use.'
  function details(trigger:HTMLElement,lines?:Edge[],item=selected) {
    if (retry && !item) return switchLayer('',filter.value)
    if (!item) return
    const person=item.layer==='figures'&&people.get(item.id)
    if(person&&sources?.figure&&!lines)return sources.figure(person)
    if(person&&lines?.length===1&&(lines[0] as Line).reading.detail==='Selected passage')return open(lines[0]!.to)
    const root=panel(item.label,trigger)
    const picks=lines?.map(e=>(e as Line).reading)
    if ('connection' in item && item.connection)
      return connectionDetail(root,item.connection,open,sources?.writings,picks?.[0]?.hash)
    if (item.layer==='writings' && sources?.writings) {
      const access=sources.writings
      const rows=picks??shown.map(e=>e.reading)
      const first=rows[0]
      const group=shown.map(e=>e.reading)
      function read(hash:string) {
        access.read(root,hash,()=>{
          root.replaceChildren(tag('p','Opening addresses reflect printed headings.'))
          for(const row of group){
            const choice=action(row.label,()=>read(row.hash))
            root.append(choice)
            if(row.hash===hash) choice.focus()
          }
        })
      }
      if (first && rows.length===1) return read(first.hash)
      root.append(tag('p','Choose a writing from the list. Verse labels give the first printed address only.'))
      for (const row of rows) root.append(action(row.label,()=>read(row.hash)))
      return
    }
    if (model && sources?.map && (item.layer==='citations' || item.layer==='documents')) {
      const rows=picks??shown.map(e=>e.reading)
      model.evidence(root,rows.filter((r):r is SourceReading=>'kind' in r),open,sources.map)
      return
    }
    if(person&&picks?.length===1)root.append(tag('p',picks[0]!.detail))
    else if(!person)root.append(tag('p',subjects[item.kind][0]+' · '+item.refs.length+' readings'))
    if ('card' in item && item.card) {
      root.append(witness(g,item.card,open))
      return
    }
    const rows=picks??item.refs
    const linked=rows.flatMap(r=>'interpretation' in r && r.interpretation?[r.interpretation]:[])
    if (linked.length===1 && rows.length===1)
      return connectionDetail(root,linked[0]!,open,sources?.writings)
    if (linked.length) {
      root.append(tag('h3','Readings in Tradition'),tag('p','These passages are associated with this figure by interpreters. Open a reading to see who makes the connection.'))
      for (const c of linked) {
        const row=tag('div')
        row.className='sourceRow'
        row.append(tag('small',c.category+' · '+c.passages[0]![0]),action(c.title,()=>{
          const body=tag('div')
          root.replaceChildren(action('← '+item.label,()=>details(trigger,lines,item)),body)
          connectionDetail(body,c,open,sources?.writings)
        }))
        root.append(row)
      }
      if (linked.length===rows.length) return
      root.append(tag('h3','Text matches'))
    }
    root.append(tag('p',caution))
    for (const ref of rows) {
      if ('interpretation' in ref && ref.interpretation) continue
      if ('kind' in ref) continue
      const row=tag('div')
      row.className='sourceRow'
      row.append(tag('small',ref.detail+' · '+ref.credit),action(ref.label,()=>open(ref.hash)),
        correction({id:item.id+'/'+ref.hash.slice(1),revision:ref.hash.split('/')[2]!,claim:item.label+' · '+ref.detail}))
      root.append(row)
    }
  }
  function search(key='',neighbour='') {
    const view=layer.value
    if(view==='figures')for(const p of people.values())if(!all.some(t=>t.id===p.id))register(p)
    matches=view==='writings'?(archive?writingTopics(archive,filter.value):[]):view==='citations' || view==='documents' ? model?.topics(view,filter.value)??[] : matching(all,view,filter.value)
    if(view==='connections' && mode.value && mode.value!=='related')
      matches=matches.filter(t=>'connection' in t && t.connection?.category===mode.value)
    list.replaceChildren(...matches.map(t=>new Option(t.label,t.id)))
    render(key,neighbour)
  }
  function render(key='',neighbour='') {
    selected=matches.find(t=>t.id===key)??matches[0]
    const data:SkyData={stars:new Map(),edges:[]}
    // Keep all search matches in the picker. A figure's sky contains
    // just its centre and the linked readings added below.
    const directory=selected?.layer==='figures'?[selected]:matches
    for (const t of directory) {
      const [,colour,shape]=subjects[t.kind]
      data.stars.set(t.id,{id:t.id,label:shape+' '+t.label,colour})
    }
    list.disabled=button.disabled=!selected
    list.value=selected?.id??''
    const item=selected
    if(layer.value==='figures')button.textContent='Explore'
    const c=item && 'connection' in item?item.connection:undefined
    const network=c && layer.value==='connections' && mode.value==='related'
    back.hidden=!network || !trail.length
    let refs:(Reading|SourceReading)[]=network?c.see.flatMap(id=>{
      const t=all.find(t=>t.id===id)
      if(!t?.connection)return []
      const [,colour,shape]=subjects[t.kind]
      data.stars.set(id,{id,label:shape+' '+t.label,colour})
      return [{hash:id,label:t.label,detail:t.connection.category,credit:t.connection.group}]
    }):item?.refs??[]
    const figure=item?.layer==='figures'
    tools.hidden=!figure
    if(figure){
      if(figureId!==item.id){scope='';figureId=item.id}
      if(!failed)loadLinks()
      const person=edition>=0&&s.editions[edition]!.books.length?people.get(item.id):undefined
      const groups=figureGroups(item.refs as Reading[],person,s,records)
      const full=groups.flat()
      category.replaceChildren(new Option('All links · '+full.length,''))
      groups.forEach((rows,i)=>{
        const option=new Option(categories[i]+' · '+rows.length,String(i))
        option.disabled=!rows.length
        category.add(option)
      })
      if(scope&&!groups[Number(scope)]?.length)scope=''
      category.value=scope
      refs=scope?groups[Number(scope)]!:full
      status.textContent=pending?'Gathering related readings…':failed?'Some related readings are unavailable.':
        scope==='2'||scope==='3'?'Shared readings may concern another figure.':''
      again.hidden=!failed

    }
    const unfiltered=refs
    refs=clusterPicker(JSON.stringify([layer.value,item?.id,scope,mode.value,filter.value]),refs,
      r=>facets(r,byId.get(r.hash)),()=>render(item?.id))
    const cluster=(el('cluster') as HTMLSelectElement).value
    const count=refs.length
    const islands=arrangement(refs.map(r=>({id:r.hash,tags:facets(r,byId.get(r.hash))})),()=>render(item?.id))
    if(item){
      if(islands.length>1){
        data.islands=islands
        data.locate=groupLayout(item.id,islands,directory.map(t=>t.id))
      }else if(figure||count>8){
        data.locate=figureLayout(item.id,refs.map(r=>r.hash),directory.map(t=>t.id))
      }else if(refs!==unfiltered||'total' in item&&matches.length===1){
        data.locate=sourceFan(item.id,refs.map(r=>r.hash))
      }
      if(data.locate)data.accent=new Set(refs.map(r=>r.hash))
    }
    const description=item?.layer==='figures'?'Connections':network?'Related stars · browse by topic':item?.layer==='connections'?'Suggested readings':item?.layer==='writings'?'Writings':item?.layer==='citations'?(item.kind==='attribution'?'Addresses':'Attributions'):
      item?.layer==='documents'?'Documents':item && 'card' in item && item.card?'Guide':item?.refs.some(r=>'interpretation' in r && r.interpretation)?'Tradition and text':'Text matches'
    const source=item && 'total' in item
    el('skyEdition').textContent=source?
      (item.layer==='documents'?matches.length+(matches.length===1?' collection':' collections'):
        item.total.toLocaleString('en-GB')+(item.total===1?' entry':' entries')):
      matches.length+(figure?(matches.length===1?' figure':' figures'):(matches.length===1?' star':' stars'))
    el('linkCount').textContent=!item?'No matching stars':description+' · '+count
    if(layer.value==='writings' && archive){
      const n=matches.reduce((sum,group)=>sum+group.refs.length,0)
      el('skyEdition').textContent=n.toLocaleString('en-GB')+(n===1?' writing':' writings')+' in '+matches.length+(matches.length===1?' group':' groups')
      if(archive.voicesMissing || archive.earlyMissing)
        el('linkCount').textContent+=' · Some collections could not be verified. Reload to retry.'
    }
    related.replaceChildren()
    related.scrollTop=0
    related.hidden=!item
    shown=[]
    if (item) {
      for (const [index,ref] of refs.entries()) {
        const interpreted='interpretation' in ref && ref.interpretation
        const label=interpreted?ref.label+' · '+(figure?ref.detail:interpreted.category):ref.label
        const style='kind' in ref?subjects[ref.kind]:undefined
        if(!network)data.stars.set(ref.hash,style?{id:ref.hash,label:style[2]+' '+label,colour:style[1]}:{id:ref.hash,label})
        const caption=network?ref.detail+' · '+label:style?ref.detail+' · '+label:label
        const edge:Line={from:item.id,to:ref.hash,kind:network || interpreted?'interpretation':'citation',caption,reading:ref}
        shown.push(edge)
        data.edges.push(edge)
        const match=byId.get(ref.hash)?.passages.find(([title])=>'Book · '+bookOf(title)===cluster)?.[0]
        const context=match&&!label.includes(match)?' · '+match:''
        const link=action((index+1)+' · '+(network?caption:label)+context,()=>network?visit(ref.hash):details(link,[edge]))
        link.dataset.star=ref.hash
        link.title=ref.detail
        related.append(link)
      }
    }
    if (loading || retry) {
      el('linkCount').textContent=retry?'Index could not be verified':'Opening sources…'
      el('skyEdition').textContent=''
      button.disabled=!retry
    }
    draw(data,item?.id??'')
    if (neighbour) {
      const target=Array.from(related.querySelectorAll('button')).find(row=>row.dataset.star===neighbour)
      target?.focus()
    }
  }
  function switchLayer(id='',query='',neighbour='') {
    el('arrange').hidden=el('cluster').hidden=true
    loading?.abort()
    loading=undefined
    retry=false
    mode.hidden=layer.value!=='connections'
    mode.value=''
    back.hidden=true
    trail.length=0
    filter.value=query
    const writings=layer.value==='writings'
    const source=writings || layer.value==='citations' || layer.value==='documents'
    filter.placeholder=writings?'Collection or opening verse':source?'Search':'Filter'
    filter.setAttribute('aria-label',writings?'Filter by author, title or opening verse':layer.value==='citations'?'Filter by attribution, work, verse or row':
      source?'Filter by collection, title or edition':'Filter stars')
    filter.disabled=false
    el('level').hidden=el('direction').hidden=active()
    filter.hidden=!active()
    list.disabled=button.disabled=false
    button.textContent=active()?'Details':'Read →'
    tools.hidden=true
    if (!active()) return restore()
    el('networkTools').hidden=false
    el('bookLinks').hidden=el('retryLinks').hidden=true
    if (source && sources && (writings?!archive:!model)) {
      const controller=loading=new AbortController()
      filter.disabled=true
      search()
      if(!writings && !sources.load){
        loading=undefined
        filter.disabled=false
        return
      }
      const request=writings?sources.writings!.directory(controller.signal):sources.load!(controller.signal)
      void request.then(data=>{
        if (controller.signal.aborted) return
        if ('units' in data) archive=data
        else model=sourceModel(data)
        loading=undefined
        filter.disabled=false
        search(id,neighbour)
      }).catch(()=>{
        if (controller.signal.aborted) return
        loading=undefined
        retry=true
        button.textContent='Retry'
        render()
      })
    } else search(id,neighbour)
  }
  function startConnections(id:string,query:string) {
    if (!all.some(t=>t.connection)) return false
    layer.value='connections'
    switchLayer(id,query)
    if (id && selected?.id===id) queueMicrotask(()=>details(list))
    else if (id) el('linkCount').textContent='This connection is unavailable in this release.'
    return true
  }
  layer.hidden=false
  layer.onchange=()=>switchLayer()
  filter.oninput=()=>search(selected?.id)
  const showSource:MapSource=(view,query,id,neighbour)=>{
    layer.value=view
    switchLayer(id,query,neighbour)
    if (!neighbour) (loading?layer:list).focus({preventScroll:true})
  }
  return {active,details,startConnections,showSource,christ:(trigger:HTMLElement)=>details(trigger,undefined,all.find(t=>t.id===g.layers.centre)),redraw:()=>render(selected?.id),
    leave:()=>{layer.value='scripture';switchLayer()},
    show:(id:string)=>{
      layer.value=people.has(id)?'figures':all.find(t=>t.id===id)!.layer
      switchLayer(id)
      list.focus({preventScroll:true})
    },
    inspect:(id:string)=>{
      const item=matches.find(t=>t.id===id)
      const edge=shown.find(e=>e.to===id)
      if(item && item.layer==='figures' && people.has(id) && sources?.figure)
        sources.figure(people.get(id)!,true)
      else if(item)details(el('space'),undefined,item)
      else if(edge)details(el('space'),[edge])
    },
    switchStar:(id:string)=>{
      if(selected?.layer==='connections' && mode.value==='related')visit(id)
      else if(matches.some(item=>item.id===id))render(id)
      else if(all.some(item=>item.id===id && item.connection)){
        layer.value='connections'
        switchLayer(id)
      }else{
        // A writing or document may have no independent topic of its own.
        const edge=shown.find(e=>e.to===id)
        if(edge)details(el('space'),[edge])
      }
    },
    choose:(id:string,fromList=false)=>{
      const edge=shown.find(e=>e.to===id)
      if (selected?.layer==='connections' && mode.value==='related' && id!==selected.id) visit(id)
      else if (edge && selected?.layer==='connections') details(el('space'),[edge])
      else if (id.startsWith('#')) open(id)
      else if (edge) details(el('space'),[edge])
      else if (!fromList && id===selected?.id) details(el('space'))
      else render(id)
    }
  }
}
