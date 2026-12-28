import { position, type subjects } from './cosmos'
import { action, tag } from './guide'
import { correction } from './correction'
import packet from './packet.json'
import { authorId, catalogue, citationCard, collectionId, documentCard, documentsFor, label, sourceCredits,
  type Entry, type Group, type Reception, type SourceView, type MapSource } from './reception'

type Kind=keyof typeof subjects
type Section=Reception['links'][number]
export type SourceReading={
  hash:string,label:string,detail:string,kind:Kind,
  author?:string,book?:string,works?:string[]
  group?:Group,rows?:Entry[],section?:Section
}
export type SourceTopic={total:number,id:string,label:string,kind:Kind,layer:SourceView|'writings',refs:SourceReading[]}
const addressId=(g:Group)=>'address/'+g[1]+'/'+g[2]+'/'+g[3]
const address=(g:Group)=>label(g)+(g[4]?'':' · Index only')
const addressKind=(g:Group)=>g[4]?'scripture':'address'
const familyKinds:Record<string,Kind>={
  'Apostolic Fathers':'fathers','Early theology':'fathers',Councils:'council',Creeds:'creed',
  'Early liturgies':'worship','Roman liturgy':'worship','Byzantine liturgy':'worship'
}

function reading(group:Group,rows:Entry[],hash:string,name:string,kind:Kind):SourceReading {
  const suffix=rows.length>1?' × '+rows.length:''
  return {hash,label:name+suffix,kind,group,rows,detail:'Indexed at '+label(group)}
}

// A single filtered result has room to spread its page of neighbours around it.
// Keep depth tied to the record. Page order has no interpretive significance.
export function sourceFan(centre:string,neighbours:string[]):typeof position {
  const slots=new Map(neighbours.map((id,i)=>[id,i]))
  return id=>{
    if (id===centre) return [0,0,0] as const
    const i=slots.get(id)
    if (i===undefined) return position(id)
    const angle=(i+.5)*Math.PI*2/neighbours.length
    return [Math.cos(angle)*.83,Math.sin(angle)*.8,position(id)[2]*.65] as const
  }
}

// Use the same query grammar as the catalogue. Build neighbours only for the
// chosen label. Repeated source rows at one address share one pickable line.
export function sourceModel(data:Reception) {
  let index:ReturnType<typeof catalogue>|undefined
  function citations(text:string):SourceTopic[] {
    index??=catalogue(data)
    const matches=index.search({text,author:''})
    const byAuthor=new Map<number,typeof matches>()
    for (const match of matches) {
      const id=match.entry[1]
      if (!byAuthor.has(id)) byAuthor.set(id,[])
      byAuthor.get(id)!.push(match)
    }
    const authors=[...byAuthor.keys()].sort((a,b)=>data.authors[a]!.localeCompare(data.authors[b]!,'en'))
    const first=matches[0]?.group
    if (first && index.isVerse(text) && matches.every(m=>m.group===first)) {
      // A verse search reverses the view without implying agreement between witnesses.
      return [{total:matches.length,id:addressId(first),label:address(first),kind:addressKind(first),layer:'citations',
        refs:authors.map(a=>reading(first,byAuthor.get(a)!.map(m=>m.entry),authorId(a),data.authors[a]!,'attribution'))}]
    }
    // Cache only the current label's address list while paging.
    let current:number|undefined
    let refs:SourceReading[]=[]
    return authors.map(a=>({
      total:byAuthor.get(a)!.length,id:authorId(a),label:data.authors[a]!,kind:'attribution',layer:'citations',
      get refs() {
        if (a===current) return refs
        current=a
        const groups=new Map<Group,Entry[]>()
        for (const {entry,group} of byAuthor.get(a)!) {
          if (!groups.has(group)) groups.set(group,[])
          groups.get(group)!.push(entry)
        }
        refs=[...groups].map(([g,rows])=>({...reading(g,rows,addressId(g),address(g),addressKind(g)),works:rows.map(row=>data.works[row[2]]??'')} ))
        return refs
      }
    }))
  }
  function documents(text:string):SourceTopic[] {
    const families=new Map<string,SourceTopic>()
    for (const section of documentsFor(data,text)) {
      const [family,,title]=section
      const kind=familyKinds[family]??'collection'
      if (!families.has(family)) families.set(family,{total:0,id:collectionId(family),label:family,kind,layer:'documents',refs:[]})
      families.get(family)!.total++
      families.get(family)!.refs.push({hash:'section/'+data.links.indexOf(section),label:title,kind,section,
        detail:'Listed in '+family})
    }
    return [...families.values()]
  }
  function topics(view:SourceView,text:string) {
    return view==='citations'?citations(text):documents(text)
  }
  function evidence(root:HTMLElement,refs:SourceReading[],open:(hash:string)=>void,map:MapSource) {
    const body=tag('div')
    body.className='reception'
    body.append(tag('p',refs[0]?.section?
      'These lines group reading suggestions. Check the author and the status of each document in context.':
      'SermonIndex attributions can include later compilers. Compare the printed address in '+data.editionName+' where available. Numbering and wording can differ.'),
      sourceCredits(data))
    for (const ref of refs) {
      if (ref.section) {
        const card=documentCard(ref.section)
        card.append(correction({id:ref.hash,revision:packet.sha256,claim:ref.section.join(' · ')}))
        body.append(card)
      } else if (ref.group && ref.rows) {
        const g=ref.group
        for (const row of ref.rows) {
          const [id,a,w]=row
          const card=citationCard(data,g,row,open)
          card.append(correction({id:'SermonIndex #'+id,revision:packet.sha256,
            claim:[label(g),data.authors[a],data.works[w]||'Work unconfirmed'].join(' · ')}))
          body.append(card)
        }
        const author=authorId(ref.rows[0]![1])
        body.append(ref.hash===author?
          action('All addresses for this attribution',()=>map('citations','',author,addressId(g))):
          action('All at '+label(g),()=>map('citations',label(g),addressId(g),author)))
      }
    }
    root.append(body)
  }
  return {topics,evidence}
}
