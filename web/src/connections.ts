import {paragraph} from './source-paragraph'
import {showExcerpt} from './excerpts'
import {presentConnection} from './saints'
import type {subjects} from './cosmos'
import type {Reader} from './reader'
import {tag,action,external} from './guide'
import {correction} from './correction'
import type {WritingAccess} from './writing-sky'

export type Connection={
  sky?:'writer'|'thread',pathway?:boolean,byline?:string,routes?:Record<string,string>,
  speaker?:string,rendering?:string,originalPhrase?:string,
  reflection?:string,code?:string,paragraph?:number,id:string,revision:string,title:string,group:string,claim:string,context?:string,
  category:string,kind:keyof typeof subjects,citation:string,source:string,
  sources?:[string,string][],lemma?:string,credit?:string,section?:number,
  observance?:{date:string,rite:string,name:string,feast:string},
  collection?:string,theme?:string,figure?:string,writing?:string,see:string[],words:[string,string][][],passages:[string,string,string[]][]
}
type Collection={version:number,edition:string,snapshot:string,items:Connection[]}

export function catalogue():Connection[] {
  if (typeof document==='undefined') return []
  const node=document.getElementById('cosmos-connections')
  if (!node) return []
  const data:Collection=JSON.parse(node.textContent!)
  if(data.version!==1)return []
  // Derive the return journey without revising an already approved parent.
  data.items.forEach(presentConnection)
  const byId=new Map(data.items.map(c=>[c.id,c]))
  for(const child of data.items){
    const parent=child.collection&&byId.get(child.collection)
    if(parent&&!parent.see.includes(child.id))parent.see.push(child.id)
  }
  return data.items
}

export function connectionsFor(reader:Reader,records=catalogue()) {
  const {verse,end}=reader.place
  const ids=new Set(reader.chapter.verses.slice(verse??0,verse===null?undefined:(end??verse)+1).map(v=>v.id))
  const prefix=['#v1',reader.edition.source.id,reader.edition.source.snapshot,''].join('/')
  return records.filter(item=>item.passages.some(([,hash,segments])=>
    hash.startsWith(prefix) && segments.some(id=>ids.has(id))))
}

type ReadingTools=(host:HTMLElement,c:Connection)=>void
let tools:ReadingTools|undefined
export function bindConnectionTools(render:ReadingTools){tools=render}

export function connectionDetail(root:HTMLElement,item:Connection,open:(hash:string)=>void,
  writing:WritingAccess|undefined,focus?:string,centre?:(id:string)=>void) {
  const content=tag('div')
  content.className='hist'
  const records=catalogue()
  const row=()=>{
    const bar=tag('div')
    bar.className='hist-row'
    content.append(bar)
    return bar
  }
  const trail:Connection[]=[]
  let paragraphTask:AbortController|undefined
  function present(c:Connection,selected?:string) {
    paragraphTask?.abort()
    const title=tag('h2',c.title)
    title.tabIndex=-1
    content.replaceChildren(tag('small',c.group+' · '+c.category),title)
    if(c.speaker)content.append(tag('strong',c.speaker))
    const quoted=!c.rendering && showExcerpt(content,c.id)
    if(writing && c.writing && c.paragraph){
      paragraphTask=new AbortController()
      const {signal}=paragraphTask
      content.append(paragraph(async()=>{
        const archive=await writing.directory(signal)
        return archive.units.find(unit=>unit.digest===c.writing)
      },c.paragraph,signal))
    }
    if(quoted)content.append(tag('small','About this connection'))
    content.append(c.rendering?tag('blockquote',c.claim):tag('p',c.claim))
    if(c.rendering)content.append(tag('small',c.rendering))
    if(c.originalPhrase){
      const phrase=tag('p',c.originalPhrase)
      phrase.lang=c.rendering?.includes('Latin')?'la':'grc'
      content.append(phrase)
    }
    if(trail.length)row().append(action('Back to '+trail.at(-1)!.title,()=>present(trail.pop()!)))
    if(centre && (c.sky||c.reflection||c.routes)) {
      const go=action('Centre on this star',()=>centre(c.id))
      go.className='centreEvidence'
      row().append(go)
    }
    if (c.context) content.append(tag('p',c.context))
    if(c.reflection) content.append(tag('h3','For prayer'),tag('p',c.reflection))
    content.append(tag('h3',quoted?'Connection reference':'Evidence'),tag('p',c.citation))
    if (c.source) row().append(external('Open source',c.source))
    for(const [label,url] of c.sources??[])row().append(external(label,url))
    if(c.lemma){
      content.append(tag('small',c.credit))
      const a=tag('a','Explore this lemma in the Greek New Testament')
      a.href='?words&edition=morphgnt-sblgnt&mode=lemma&q='+encodeURIComponent(c.lemma)
      row().append(a)
    }
    if(c.observance){
      const a=tag('a','Open in Liturgical Year')
      a.href='?year&service='+encodeURIComponent(c.id)
      row().append(a)
    }
    const digest=c.writing
    if (writing && digest) {
      row().append(action('Read in Empyreum',()=>{
        const body=tag('div')
        content.replaceChildren(action('Back to '+c.title,()=>present(c,selected)),body)
        writing.read(body,'writing/'+digest+(c.section?'#'+c.section:''),undefined,c.paragraph)
      }))
    }
    if (c.words.length) {
      content.append(tag('h3','Compare the two spans'),tag('p','Open each word in its source edition. Word order and the number of words can differ.'))
      c.words.forEach((span,i)=>{
        const links=row()
        links.append(tag('strong','Span '+(i+1)))
        for (const [label,hash] of span) links.append(external(label,'?words'+hash))
      })
      content.append(tag('small','OSHB · Swete Septuagint · SBL Greek New Testament (Michael W. Holmes) · Clementine Vulgate. Word study includes full credits and terms.'))
    }
    if (c.passages.length) {
      content.append(tag('h3','Suggested readings'),tag('p','WEB British · printed addresses. Numbering can differ across editions. Use References to return to the connection.'))
      const links=row()
      for (const [label,hash] of c.passages) {
        const b=action(label,()=>open(hash))
        if (hash===selected) b.setAttribute('aria-current','true')
        links.append(b)
      }
    }
    tools?.(content,c)
    const children=records.filter(item=>item.collection===c.id)
    if(children.length){
      content.append(tag('h3','Patristic readings · '+children.length),
        tag('p','Choose a theme. Scripture links include editorial parallels. Open a reading to check its source and scope.'))
      for(const theme of new Set(children.map(item=>item.theme))){
        const group=tag('details')
        const items=children.filter(item=>item.theme===theme)
        group.append(tag('summary',theme+' · '+items.length))
        for(const item of items){
          const entry=tag('article')
          const button=action(item.title,()=>{trail.push(c);present(item)})
          entry.append(button)
          if(!showExcerpt(entry,item.id))entry.append(tag('p',item.claim))
          group.append(entry)
        }
        content.append(group)
      }
    }
    const related=c.see.filter(id=>!children.some(item=>item.id===id))
    if (related.length) {
      const roles=new Set(related.map(id=>c.routes?.[id]??'Related connections'))
      for(const role of roles){
        content.append(tag('h3',role))
        if(role==='Shared passage')content.append(tag('p','These readings share at least one verse. Their interpretations may differ.'))
        const links=row()
        for(const id of related){
          if((c.routes?.[id]??'Related connections')!==role)continue
          const next=records.find(r=>r.id===id)
          if(next)links.append(action(next.title,()=>{trail.push(c);present(next)}))
        }
      }
    }
    const share=tag('a','Link to this connection')
    share.href='?view='+(c.sky?'constellation':'connections')+'&id='+encodeURIComponent(c.id)
    row().append(share)
    content.append(correction({id:c.id,revision:c.revision,claim:c.claim}))
    title.focus({preventScroll:true})
    const modal=content.closest('dialog')
    if (modal) {
      modal.scrollTop=0
      if(title.getBoundingClientRect().bottom>modal.getBoundingClientRect().bottom)
        title.scrollIntoView({block:'start',behavior:'instant'})
    }
  }
  root.append(content)
  present(item,focus)
}
