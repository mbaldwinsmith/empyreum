// Input comes only from the build-time register or a digest-checked private file.
type Entry=[id:number,author:number,work:number]
type Group=[book:string,code:string,chapter:number,verse:number,sid:string,entries:Entry[]]
export type Reception={
  version:1, edition:string, editionName:string, snapshot:string, register:string,
  authors:string[],works:string[],groups:Group[],
  links:[category:string,edition:string,title:string,url:string][],
  index:{credit:string,source:string,license:string,changes:string}
}
type Filter={text:string,author:string,limit?:Set<string>}
const number=(n:number)=>n.toLocaleString('en-GB')
const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replaceAll('æ','ae').replace(/\s+/g,' ').trim()
const label=(g:Group)=>g[0]+' '+g[2]+':'+g[3]

export function catalogue(data:Reception) {
  const authors=data.authors.map(norm),works=data.works.map(norm)
  const names=data.groups.map(g=>norm(label(g)+' '+g[1]+' '+g[2]+':'+g[3]))
  const books=new Set(data.groups.flatMap(g=>[norm(g[0]),norm(g[1])]))
  const total=data.groups.reduce((n,g)=>n+g[5].length,0)
  function search({text,author,limit}:Filter) {
    const query=norm(text)
    const exact=/^(.+?)\s+(\d+)(?::(\d+))?$/.exec(query)
    const scripture=exact && books.has(exact[1]!)
    const match=authors.map(a=>a.includes(query))
    const source=works.map(w=>w.includes(query))
    const found:{group:Group,entry:Entry}[]=[]
    data.groups.forEach((g,i)=>{
      if (limit && (!g[4] || !limit.has('segment:'+g[4]))) return
      const address=exact?(norm(g[0])===exact[1] || norm(g[1])===exact[1]):false
      if (scripture && (!address || Number(exact[2])!==g[2] || (exact[3] && Number(exact[3])!==g[3]))) return
      const all=scripture || names[i]!.includes(query)
      for (const entry of g[5]) {
        const [id,a,w]=entry
        if (author && data.authors[a]!==author) continue
        if (all || match[a] || source[w] || query==='#'+id) found.push({group:g,entry})
      }
    })
    return found.sort((x,y)=>x.entry[0]-y.entry[0])
  }
  return {total,search}
}

function el<K extends keyof HTMLElementTagNameMap>(name:K,text='') {
  const item=document.createElement(name)
  item.textContent=text
  return item
}
function link(title:string,url:string) {
  const a=el('a',title+' ↗')
  a.target='_blank'
  a.rel='noreferrer'
  a.href=url
  return a
}
function control(title:string,run:()=>void) {
  const b=el('button',title)
  b.type='button'
  b.onclick=run
  return b
}
function picker(name:string,all:string,values:string[]) {
  const s=el('select')
  s.setAttribute('aria-label',name)
  s.append(new Option(all,''),...values.map(v=>new Option(v,v)))
  return s
}
function box(text:string) {
  const p=el('p',text)
  p.className='sourceNote'
  return p
}
export function browseSources(root:HTMLElement,data:Reception,open?:((hash:string)=>void),passage?:{label:string,limit:Set<string>}) {
  const cat=catalogue(data)
  const body=el('div')
  body.className='reception'
  const tabs=el('div')
  tabs.className='sourceTabs'
  const citations=control('Scripture index',()=>view(true))
  const documents=control('Reading room',()=>view(false))
  tabs.append(citations,documents)
  const credit=el('details')
  credit.append(el('summary','Sources and limitations'),link(data.index.credit,data.index.source),
    el('p',data.index.changes),link('CC BY 4.0',data.index.license),
    el('p','The index covers '+number(data.groups.length)+' addresses. Attribution labels include collections, reported speech and extracts transmitted through compilers. An entry alone cannot establish authorship or endorsement. Read the whole source.'),
    el('p','Reading room links open external editions. CCEL section pages may require Next for the text. Letters, editorial notes and later explanations have their own authors. Inclusion under a council does not give every document conciliar authority.'),
    el('small','Register '+data.register))
  const filter=el('input')
  filter.type='search'
  filter.placeholder='Try John 1:1, Didache or #27944'
  filter.setAttribute('aria-label','Find a passage, work, attribution or row')
  const attribution=picker('Attribution','All '+data.authors.length+' attribution labels',[...data.authors].sort())
  const collection=picker('Collection','All collections',[...new Set(data.links.map(row=>row[0]))])
  const message=el('p')
  message.setAttribute('role','status')
  const results=el('div')
  const pager=el('div')
  pager.className='sourceTabs'
  const prev=control('Previous',()=>page(-1))
  const next=control('Next',()=>page(1))
  pager.append(prev,next)
  const note=box('')
  const scope=control('Search all passages',()=>{passage=undefined;run()})
  const clear=control('Clear',()=>{filter.value=attribution.value=collection.value='';run();filter.focus()})
  const filters=el('div')
  filters.className='sourceFilters'
  filters.append(filter,clear,attribution,collection)
  body.append(tabs,note,credit,scope,filters,message,pager,results)
  root.replaceChildren(body)
  let byVerse=true
  let offset=0
  let matches:ReturnType<typeof cat.search>=[]
  const size=12
  function page(step:number) {
    offset+=step*size
    prev.disabled=offset===0
    next.disabled=offset+size>=matches.length
    pager.hidden=matches.length<=size
    message.textContent=matches.length?
      number(offset+1)+'–'+number(Math.min(matches.length,offset+size))+' of '+number(matches.length)+' entries':
      'No index entries here. Check the source numbering or try a different filter.'
    results.replaceChildren()
    for (const {group:g,entry:[id,a,w]} of matches.slice(offset,offset+size)) {
      const card=el('article')
      card.append(el('small',label(g)+'  ·  SermonIndex #'+id),el('h3',data.authors[a]),
        el('p',data.works[w] || 'Work unconfirmed'),
        link('Source chapter','https://www.sermonindex.net/commentary/ecf/'+g[1]+'/'+g[2]+'/'))
      if (g[4]) {
        const hash=['#v1',data.edition,data.snapshot,'v','segment:'+g[4]].join('/')
        const name=data.editionName+' · '+label(g)
        card.append(open?control(name,()=>open(hash)):link(name,'https://mbaldwinsmith.github.io/empyreum/'+hash))
      } else card.append(el('p','No running verse at this address in '+data.editionName+'.'))
      results.append(card)
    }
    if (step) {
      const target=step>0 && !next.disabled || prev.disabled?next:prev
      target.focus({preventScroll:true})
      message.scrollIntoView({block:'center'})
    }
  }
  function run() {
    scope.hidden=!passage || !byVerse
    results.replaceChildren()
    if (byVerse) {
      note.textContent=(passage?passage.label+' · ':'')+number(cat.total)+' catalogue entries. These are source attributions. '+data.editionName+' opens the same printed address where available. Numbering and wording can differ.'
      matches=cat.search({text:filter.value,author:attribution.value,...(passage?{limit:passage.limit}:{})})
      offset=0
      page(0)
    } else {
      note.textContent='Explore the seven councils, creeds, liturgies and other sources. Check each document’s title and context before citing it.'
      pager.hidden=true
      const rows=data.links.filter(row=>(!collection.value || collection.value===row[0]) &&
        norm(row.slice(0,3).join(' ')).includes(norm(filter.value)))
      message.textContent=rows.length?rows.length+' of '+data.links.length+' source links':'No matching sources.'
      for (const [family,edition,title,url] of rows) {
        const card=el('article')
        card.append(el('small',family),el('h3',title),el('p',edition),link('Open source',url))
        results.append(card)
      }
    }
  }
  function view(index:boolean) {
    byVerse=index
    citations.setAttribute('aria-pressed',String(index))
    documents.setAttribute('aria-pressed',String(!index))
    attribution.hidden=!index
    collection.hidden=index
    filter.placeholder=index?'Try John 1:1, Didache or #27944':'Try Nicaea or Cassian'
    filter.value=''
    run()
  }
  filter.oninput=attribution.onchange=collection.onchange=run
  view(true)
}
