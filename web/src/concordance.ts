import {showExcerpt,parallelKey} from './excerpts'
import {writer,editorial} from './saints'
import semantic from './semantic-pin.json'
import {printed} from './printed'
import { action, tag } from './guide'
import { checked } from './scripture'
import { writingLink } from './journeys'
import type { Reader } from './reader'
import type { Unit } from './history'
import pin from './concordance-pin.json'

type Hit=[unit:number,paragraph:number,verse:number,length:number,verseStart:number,
  same:number,writingStart:number,overlap:number]
export type Index={
  units:[string,string,string,string][], verses:[number,string,string,string][],
  eds:[string,string,string][], hits:Hit[]
}
let pending:Promise<Index>|undefined
export function index(){
  return pending??=checked<Index>('./concordance-'+pin.index+'.json',pin.index,new AbortController().signal)
    .then(data=>{for(const unit of data.units)unit[0]=writer(unit[0]);return data})
    .catch(error=>{pending=undefined;throw error})
}

export type Inspect=(item:HTMLElement,link:HTMLAnchorElement,digest:string,paragraph:number)=>void
export function concordance(parent:HTMLElement,selection:Reader|Unit,move?:(n:number)=>void, inspect?:Inspect){
  if(document.querySelector<HTMLMetaElement>('meta[name="concordance-release"]')?.content!==pin.index ||
    (pin.withdrawn as string[]).includes(pin.accepted))return
  const writing='digest' in selection?selection:undefined
  const passages=new Map<string,string>()
  let edition='',snapshot=''
  if('chapter' in selection){
    const {verse,end}=selection.place
    edition=selection.edition.source.id
    snapshot=selection.edition.source.snapshot
    for(const v of verse===null?selection.chapter.verses:selection.chapter.verses.slice(verse,(end??verse)+1))
      passages.set(v.id,v.text)
  }
  const box=tag('details')
  box.className='hist'
  box.append(tag('summary',inspect?'Shared English wording':writing?'Concordance · Scripture parallels':'Concordance · patristic parallels'))
  const host=tag('div')
  box.append(host)
  printed(parent,index,writing,edition,snapshot,passages,move,inspect)
  parent.prepend(box)
  if(!inspect)semanticLinks(parent,writing,edition,snapshot,passages,move)
  const load=async()=>{
    const status=tag('p','Checking shared wording…')
    status.setAttribute('role','status')
    host.replaceChildren(status)
    try{
      const data=await index()
      if(!host.isConnected)return
      const ed=data.eds.findIndex(e=>e[1]===edition && e[2]===snapshot)
      const unit=data.units.findIndex(u=>u[2]===writing?.digest)
      if(writing?unit<0:ed<0){status.textContent='Outside the indexed collection.';return}
      const rows=data.hits.filter(([u,,v])=>writing?u===unit:
        data.verses[v]![0]===ed && passages.has(data.verses[v]![3]))
      if(!rows.length){
        status.textContent='No match of ten consecutive words in this scan. Short quotations and allusions may still be present.'
        return
      }
      const list=tag('div')
      host.append(tag('p','Shared English wording can come from a translator, heading or editor. It cannot establish a quotation. Each pair retains its longest match. Overlapping targets share at least ten words in the writing, including across editions.'),list)
      function page(start:number){
        list.replaceChildren()
        status.textContent=(start+1)+'–'+Math.min(start+10,rows.length)+' of '+rows.length+' wording matches'
        const next=(i:number)=>{page(i);status.tabIndex=-1;status.focus()}
        if(start)list.append(action('Previous matches',()=>next(start-10)))
        for(const [u,p,v,n,j,same,i,overlap] of rows.slice(start,start+10)){
          const [author,title,digest,kind]=data.units[u]!
          const [e,book,ref,sid]=data.verses[v]!
          const [name,id,snap]=data.eds[e]!
          const article=tag('article')
          const address=name+' · '+book+' '+ref
          const line=writing?writing.paragraphs[p-1]!:passages.get(sid)!
          const offset=writing?i:j
          const tokens=[...line.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)]
          const first=tokens[offset],last=tokens[offset+n-1]
          const dest=tag('p')
          const link=tag('a',writing?address:author+' · '+title+' · ¶'+p)
          link.href=writing?['#v1',id,snap,'v',sid].join('/'):writingLink({digest} as Unit,p)
          article.append(tag('strong',writing?'Paragraph '+p:address+' · '+kind),dest)
          dest.append(link)
          if(first && last)article.append(tag('p',line.slice(first.index,last.index!+last[0].length)))
          article.append(tag('small',n+' words · '+same+(same===1?' target':' targets')+' for this exact span'))
          if(overlap>1){
            const peers=tag('details')
            peers.append(tag('summary','Other overlapping targets · '+(overlap-1)))
            for(const [a,b,c,length,,,pos] of data.hits){
              if(a!==u || b!==p || v===c || Math.min(i+n,pos+length)-Math.max(i,pos)<10)continue
              const [other,title,number,segment]=data.verses[c]!
              const [label,source,revision]=data.eds[other]!
              const row=tag('p')
              const related=tag('a',label+' · '+title+' '+number+' · '+length+' words')
              related.href=['#v1',source,revision,'v',segment].join('/')
              row.append(related)
              peers.append(row)
            }
            article.append(peers)
          }
          if(writing && move)article.append(action('Read paragraph '+p,()=>move(p)))
          inspect?.(article,link,digest,p)
          list.append(article)
        }
        if(start+10<rows.length)list.append(action('Next matches',()=>next(start+10)))
      }
      page(0)
    }catch{
      status.textContent='Concordance unavailable.'
      host.append(action('Retry concordance',load))
    }
  }
  box.ontoggle=()=>{if(box.open && !host.childElementCount)void load()}
}

export type Parallel=[string,number,string,string[],string,[string,string[]][]?]
let verified:Promise<Parallel[]>|undefined
export function readings(){
  const raw=document.getElementById('semantic-links')?.textContent
  if(!raw || (semantic.withdrawn as string[]).includes(semantic.accepted))return Promise.resolve<Parallel[]>([])
  return verified??=crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)).then(bytes=>{
    if(Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')!==semantic.accepted)
      throw Error('Reading verification failed')
    const rows=JSON.parse(raw) as Parallel[]
    for(const row of rows)row[4]=editorial(row[4])
    return rows
  })
}
export function hasIndex(){
  return document.querySelector<HTMLMetaElement>('meta[name="concordance-release"]')?.content===pin.index &&
    !(pin.withdrawn as string[]).includes(pin.accepted)
}
function semanticLinks(parent:HTMLElement,writing:Unit|undefined,edition:string,snapshot:string,
  passages:Map<string,string>,move?: (n:number)=>void){
  const raw=document.getElementById('semantic-links')?.textContent
  if(!raw || (semantic.withdrawn as string[]).includes(semantic.accepted))return
  if(!writing && (edition!==semantic.edition || snapshot!==semantic.snapshot))return
  const box=tag('details')
  box.className='hist semantic'
  void readings().then(all=>{
    const rows=all.filter(([id,,,vs,,other])=>writing?id===writing.digest:[vs,...(other??[]).map(t=>t[1])].some(group=>group.some(v=>passages.has(v))))
    if(!rows.length)return
    box.append(tag('summary','Interpretive parallels · '+rows.length))
    parent.prepend(box)
    async function render(){
      const status=tag('p','Opening parallels…')
      box.append(status)
      try{
        const data=await index()
        const list=tag('div')
        for(const row of rows){
          const [id,p,label,vs,note,other=[]]=row
          const [author,title]=data.units.find(u=>u[2]===id)!
          const item=tag('article')
          const targets:[string,string[]][]=[[label,vs],...other]
          item.append(tag('strong',writing?'Paragraph '+p:targets.filter(t=>t[1].some(v=>passages.has(v))).map(t=>t[0]).join(' · ')))
          for(const [name,ids] of targets){
            const a=tag('a',writing?'WEB British · '+name:author+' · '+title+' · ¶'+p)
            a.href=writing?['#v1',semantic.edition,semantic.snapshot,...(ids.length===1?['v',ids[0]]:['r',ids[0],ids.at(-1)])].join('/'):writingLink({digest:id} as Unit,p)
            const line=tag('p')
            line.append(a)
            item.append(line)
            if(!writing)break
          }
          showExcerpt(item,parallelKey(row))
          item.append(tag('p',note))
          if(writing && move)item.append(action('Read paragraph '+p,()=>move(p)))
          list.append(item)
        }
        status.replaceWith(tag('p','These readings connect ideas and images. A parallel alone cannot establish direct quotation.'),list)
      }catch{status.replaceWith(action('Retry parallels',()=>{box.querySelector('button')?.remove();void render()}))}
    }
    box.ontoggle=()=>{if(box.open && box.childElementCount===1)void render()}
  }).catch(()=>{})
}
