import { resolve } from './places'
import type { Reader } from './reader'
import type { Scripture } from './scripture'
import { correction } from './correction'

export type Cell=[string,string,string,string[]]
export type Alignment={name:string,cells:Cell[],unnumbered?:string}
export type Member={title:string,code:string,sources:string[],aliases:string[],included:boolean,disputed:boolean,appendix:boolean,note:string}
export type Card={id:string,revision:string,title:string,body:string,refs:[string,string][],links:[string,string][]}
type Facet=[subject:'fathers'|'theme'|'scripture'|'worship',author:string,work:string,tradition:string,role:string]
export type Guide={
  layers:{
    version:1, centre:string, cards:Record<string,Facet>,
    searches:[string,'revelation'|'persons'|'theme'|'worship',string,string[][]][],
    hits:Record<string,[edition:number,segment:string,label:string,clause:number][]>
  },
  version:1, revision:string, rows:Alignment[],
  profiles:{key:string,title:string,url:string}[],
  catalogues:Record<string,Record<string,Member[]>>,
  starts:Record<string,Record<string,string>>,
  trails:{title:string,cards:Card[]}[], credits:string[],
  step:{credit:string,source:string,terms:string}
}
export function tag<K extends keyof HTMLElementTagNameMap>(type:K,text='') {
  const el=document.createElement(type)
  el.textContent=text
  return el
}
export function action(name:string,click:()=>void) {
  const b=tag('button',name)
  b.onclick=click
  return b
}
export function external(label:string,href:string) {
  const a=tag('a',label+' ↗︎')
  a.href=href
  a.target='_blank'
  a.rel='noreferrer'
  a.className='citation'
  return a
}
export function select(label:string) {
  const el=tag('select')
  el.setAttribute('aria-label',label)
  return el
}

export function witness(g:Guide,c:Card,open:(hash:string)=>void) {
  const section=tag('section')
  const [,who,work,tradition,role]=g.layers.cards[c.id]!
  section.append(tag('h3',c.title),tag('small',[who,work,tradition,role].join(' · ')),tag('p',c.body))
  for (const [label,ref] of c.refs) section.append(action(label,()=>open('#'+ref)))
  for (const [label,url] of c.links) section.append(external(label,url))
  section.append(correction({id:c.id,revision:c.revision,claim:c.title+' · '+c.body}))
  return section
}

export function included(row:Facet,values:string[]) {
  return values.every((value,i)=>!value || row[i+1]===value)
}

export function trails(g:Guide, open:(hash:string)=>void, reader?:Reader) {
  const root=tag('div')
  root.className='trails'
  const cardsById=new Map<string,HTMLElement>()
  const filters=['Author or source','Work','Tradition'].map((label,i)=>{
    const picker=select(label)
    const values=new Set(Object.values(g.layers.cards).map(row=>row[i+1]!))
    picker.append(new Option(label+' · all',''),...Array.from(values).sort().map(v=>new Option(v,v)))
    picker.onchange=apply
    return picker
  })
  const message=tag('p')
  message.setAttribute('role','status')
  function apply() {
    const values=filters.map(f=>f.value)
    let total=0
    for (const [id,section] of cardsById) {
      const match=included(g.layers.cards[id]!,values)
      section.hidden=!match
      section.previousElementSibling!.toggleAttribute('hidden',match)
      if (match) total++
    }
    message.textContent=total+' of '+cardsById.size+' steps shown'+
      (total===cardsById.size?'':'. Hidden steps are marked in their original order.')
  }
  for (const t of g.trails) {
    const cards=t.cards.filter(c=>!reader || c.refs.some(([,ref])=>{
      const at=resolve(reader.editions,'#'+ref)
      const p=reader.place
      if (!at || at.edition!==p.edition || at.book!==p.book || at.chapter!==p.chapter) return false
      return p.verse===null || ((at.verse??0)<=(p.end??p.verse) && (at.end??at.verse??0)>=p.verse)
    }))
    if (!cards.length) continue
    const trail=tag('details')
    trail.append(tag('summary',t.title))
    for (const c of cards) {
      const section=witness(g,c,open)
      const missing=tag('p','Step '+(t.cards.indexOf(c)+1)+' hidden by filters · '+c.title)
      missing.hidden=true
      trail.append(missing,section)
      cardsById.set(c.id,section)
    }
    root.append(trail)
  }
  if (root.childElementCount) {
    const bar=tag('div')
    bar.className='trailFilters'
    bar.append(...filters,action('Clear filters',()=>{for(const f of filters) f.value='';apply()}))
    root.prepend(tag('h3','Scripture and Tradition'),bar,message)
    apply()
    const credits=tag('details')
    credits.append(tag('summary','Editions and translators'),...g.credits.map(c=>tag('p',c)))
    root.append(credits)
  }
  return root
}

export function browse(g:Guide,r:Reader,root:HTMLElement,open:(book:number,chapter:number)=>void) {
  const key=r.edition.source.id.slice(8)
  const profile=select('Canon profile')
  const book=select('Profile book')
  const result=tag('div')
  const order=document.getElementById('ringProfile') as HTMLSelectElement|null
  const previous=order?.value || root.querySelector('select')?.value
  profile.append(...g.profiles.map(p=>new Option(p.title,p.key)))
  if (previous) profile.value=previous
  root.replaceChildren(profile,book,result)
  function populate() {
    const p=g.profiles[profile.selectedIndex]!
    const rows=g.catalogues[key]![p.key]!
    book.replaceChildren(...rows.map((v,i)=>new Option(v.title+
      (!v.included?' · outside profile':!v.sources.length?' · missing in edition':v.disputed?' · local variation':v.appendix?' · appendix':''),String(i))))
    let active=-1
    rows.forEach((v,n)=>{
      if (!v.sources.includes(r.book.code)) return
      const start=g.starts[key]?.[v.code+'/'+r.book.code]
      if (!start) { active=n; return }
      const i=r.book.chapters.findIndex(c=>c.label===start)
      if (i>=0 && r.place.chapter>=i) active=n
    })
    book.selectedIndex=Math.max(0,active)
    function describe() {
      const v=rows[book.selectedIndex]!
      const note=[!v.included?'Outside this profile.':'',!v.sources.length?'Missing in this edition.':'',
        v.disputed?'Reception varies by Church.':'',v.note,v.aliases.join(' · ')].filter(Boolean).join(' ')
      result.replaceChildren(tag('p',note))
      for (const code of v.sources) {
        const index=r.edition.books.findIndex(b=>b.code===code)
        const native=r.edition.books[index]!
        const first=g.starts[key]?.[v.code+'/'+code]
        const chapter=first?native.chapters.findIndex(c=>c.label===first):0
        if (chapter<0) { result.append(tag('p','Awaiting alignment.')); continue }
        result.append(action('Read '+native.name+' '+native.chapters[chapter]!.label,()=>open(index,chapter)))
      }
      result.append(external('Profile source',p.url),correction({id:p.key+'/'+v.code+'/'+key+'/'+book.value,
        revision:g.revision,claim:v.title+' · '+v.sources.join(', ')+' · '+note}))
    }
    book.onchange=describe
    describe()
  }
  profile.onchange=()=>{
    populate()
    if (order && order.value!==profile.value) {
      order.value=profile.value
      order.dispatchEvent(new Event('change'))
    }
  }
  populate()
}

export function matched(rows:Alignment[],key:string,book:string,chapter:string,label?:string) {
  return rows.filter(row=>row.cells.some(([k,b,c,vs])=>k===key && b===book && c===chapter && (!label || vs.includes(label))))
}

export function dual(g:Guide,s:Scripture,r:Reader) {
  const key=r.edition.source.id.slice(8)
  const other=new Set<string>()
  for (const row of matched(g.rows,key,r.book.code,r.chapter.label,r.selected?.label)) {
    for (const [k,b,c] of row.cells) {
      if (b!==r.book.code || c===r.chapter.label) continue
      const edition=s.listings.find(e=>e.source.id==='edition:'+k)!
      other.add(edition.title.split(' · ')[0]+' '+c)
    }
  }
  return [...other].join(' / ')
}
