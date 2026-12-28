import {discoveryQuery,group} from './discover'
import {action,external,select,tag} from './guide'
import {checked} from './scripture'
import {writingLink} from './journeys'
import type {Unit} from './history'
import type {Index,Inspect} from './concordance'
import pin from './printed-pin.json'

type Target=Index['verses'][number]
type Row=[unit:number,paragraph:number,note:number,offset:number,printed:string,
  flags:string[],targets:number[],same:number[],other:number[],position:number]
type Printed={rows:Row[],targets:Target[],urls:string[]}
let request:Promise<Printed>|undefined
function fetchPrinted(){
  return request??=checked<Printed>('./printed-'+pin.index+'.json',pin.index,new AbortController().signal)
    .catch(error=>{request=undefined;throw error})
}
const warnings:Record<string,string>={
  'Check numbering':'Numbering differs between traditions. Check the edition.',
  'Range start only':'Only the first verse of the range is linked.',
  'Continuation':'Further references may follow in the source.',
  'Check name':'Check the abbreviated book name.',
  'No literal target':'No literal verse target in this release.',
  'Different label nearby':'Nearby wording also points to a different address.'
}

export function printed(parent:HTMLElement,index:()=>Promise<Index>,writing:Unit|undefined,
  edition:string,snapshot:string,passages:Map<string,string>,move?: (n:number)=>void, inspect?:Inspect){
  if(!printedAvailable())return
  const box=tag('details')
  box.className='hist printed'
  const summary=tag('summary','Printed references · notes and inline')
  const host=tag('div')
  box.append(summary,host)
  parent.prepend(box)
  async function load(){
    const status=tag('p','Checking printed references…')
    status.setAttribute('role','status')
    host.replaceChildren(status)
    try{
      const [base,data]=await Promise.all([index(),fetchPrinted()])
      if(!host.isConnected)return
      const ed=base.eds.findIndex(t=>t[1]===edition && t[2]===snapshot)
      const uid=base.units.findIndex(t=>t[2]===writing?.digest)
      if(writing?uid<0:ed<0){status.textContent='Outside this edition.';return}
      const matches=data.rows.filter(r=>writing?r[0]===uid:r[6].some(k=>{
        const t=data.targets[k]!
        return t[0]===ed && passages.has(t[3])
      })).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||a[9]-b[9])
      if(!matches.length){status.textContent='No printed reference found here. Ranges are indexed at their first verse only.';return}
      const filter=select('Printed reference type')
      for(const label of ['All printed references','Footnotes','Inline','Check numbering','No literal target'])
        filter.add(new Option(label))
      const query=tag('input')
      query.type='search'
      query.placeholder='Find a writer, work or address'
      query.setAttribute('aria-label',query.placeholder)
      const list=tag('div')
      host.append(tag('p','These references may come from an editor, translator or heading. Links use the printed numbers literally. They do not establish which verse the writer intended. Check the source for continuations and other numbering.'),query,filter,list)
      let rows=matches
      function search(){
        const q=query.value.trim().toLowerCase()
        rows=matches.filter(r=>{
          const i=filter.selectedIndex
          if(i===1 && !r[2] || i===2 && r[2] || i>=3 && !r[5].includes(filter.value))return false
          const [name,title]=base.units[r[0]]!
          return !q || [name,title,r[4],...r[6].map(k=>data.targets[k]!.slice(1,3).join(' '))].join(' ').toLowerCase().includes(q)
        })
        page(0)
      }
      function address(parent:HTMLElement,[e,book,ref,sid]:Target){
        const [name,id,rev]=base.eds[e]!
        const a=tag('a',name+' · '+book+' '+ref)
        a.href=['#v1',id,rev,'v',sid].join('/')
        const p=tag('p')
        p.append(a)
        parent.append(p)
      }
      function page(start:number){
        list.replaceChildren()
        status.textContent=rows.length?(start+1)+'–'+Math.min(start+8,rows.length)+' of '+rows.length+' printed references':'No references match these filters.'
        const turn=(n:number)=>{page(n);status.tabIndex=-1;status.focus()}
        if(start)list.append(action('Previous references',()=>turn(start-8)))
        for(const [u,p,n,,text,flags,targets,same,other] of rows.slice(start,start+8)){
          const [author,title,digest,kind]=base.units[u]!
          const item=tag('article')
          item.append(tag('strong',text+' · '+(n?'Source note '+n:'Inline')+' · ¶'+p))
          if(!writing){
            const link=tag('a',author+' · '+title+' · '+kind)
            link.href=writingLink({digest} as Unit,p)
            const dest=tag('p')
            dest.append(link)
            item.append(dest)
          }else if(move)item.append(action('Read paragraph '+p,()=>move(p)))
          if(flags.length)item.append(tag('p',flags.map(f=>warnings[f]??f).join(' ')))
          if(writing && targets.length){
            item.append(tag('small','Literal lookup'))
            for(const k of targets)address(item,data.targets[k]!)
          }
          if(same.length||other.length){
            const links=tag('details')
            links.append(tag('summary',n?'Shared wording near the marker':'Shared wording in this paragraph'))
            for(const [label,keys] of [['Same address',same],['Different address',other]] as const){
              if(keys.length)links.append(tag('small',label))
              for(const k of keys)address(links,base.verses[k]!)
            }
            item.append(links)
          }
          if(!inspect)item.append(external('Source transcription',data.urls[u]!))
          const source=item.querySelector<HTMLAnchorElement>('a[href^="#w1/"]')
          if(source)inspect?.(item,source,digest,p)
          list.append(item)
        }
        if(start+8<rows.length)list.append(action('Next references',()=>turn(start+8)))
      }
      query.oninput=filter.onchange=search
      page(0)
    }catch{
      host.replaceChildren(tag('p','Printed references unavailable.'),action('Retry printed references',load))
    }
  }
  box.ontoggle=()=>{if(box.open && !host.childElementCount)void load()}
}

export function printedAvailable(){
  return document.querySelector<HTMLMetaElement>('meta[name="printed-release"]')?.content===pin.index &&
    !(pin.withdrawn as string[]).includes(pin.accepted)
}

export async function printedSearch(host:HTMLElement,index:()=>Promise<Index>,text:string,signal:AbortSignal){
  if(!printedAvailable())return
  const box=tag('div')
  box.className='discovery'
  box.textContent='Checking printed references…'
  host.append(box)
  try{
    const [base,data]=await Promise.all([index(),fetchPrinted()])
    if(signal.aborted)return
    const match=discoveryQuery(text)
    const byUnit=base.units.map(([name,title])=>match([name,title]))
    const byTarget=data.targets.map(([,book,ref])=>match([],[book+' '+ref]))
    const rows=data.rows.filter(r=>byUnit[r[0]] || r[6].some(i=>byTarget[i]) || match([r[4]]))
    box.replaceChildren(tag('p','Printed markers may come from editors, translators or headings. Ranges use their first verse. Check the original wording and numbering before drawing conclusions.'))
    if(!rows.length)box.append(tag('p','No printed markers matched. Try a writer or a full verse address.'))
    group(box,'Printed references').page(rows,([u,p,n,,text,flags,targets])=>{
      const [author,title,digest,kind]=base.units[u]!
      const item=tag('article')
      item.append(external(author+' · '+title+' · ¶'+p,writingLink({digest} as Unit,p)),tag('small',kind),
        tag('p',text+' · '+(n?'Source note '+n:'Inline')))
      if(flags.length)item.append(tag('small',flags.map(f=>warnings[f]??f).join(' ')))
      for(const k of targets){
        const [e,book,ref,sid]=data.targets[k]!
        const [name,id,rev]=base.eds[e]!
        item.append(external(name+' · '+book+' '+ref,['#v1',id,rev,'v',sid].join('/')))
      }
      return item
    })
  }catch{if(!signal.aborted)box.textContent='Printed references could not be verified. Try again.'}
}
