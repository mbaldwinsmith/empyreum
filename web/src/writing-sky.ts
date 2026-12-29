import {nameQuery} from './saints'
import type { Archive, Unit } from './history'
import type { SourceTopic } from './source-sky'

export type WritingAccess={
  directory:(signal:AbortSignal)=>Promise<Archive>
  read:(root:HTMLElement,id:string,back?:()=>void,line?:number)=>void
}

// Local handles inside one pinned projection, never durable catalogue IDs.
export const writingId=(u:Unit)=>'writing/'+u.digest
export const seriesId=(a:Archive,u:Unit)=>'series/'+(a.periods[u.period]!.key??a.periods[u.period]!.name)

export function writingTopics(data:Archive,text:string) {
  const query=nameQuery(text).toLowerCase().replace(/\s+/g,' ')
  const verse=/^.+ \d+:\d+$/.test(query)
  const groups=new Map<string,SourceTopic>()
  for (const u of data.units) {
    const name=data.periods[u.period]!.name
    const ref=u.conflict?null:u.ref
    const address=ref?.label.replace(/^\S+/,code=>data.books[code]??code)??''
    if (verse) {
      if (u.conflict) continue
      if (![address,ref?.label].some(v=>v?.toLowerCase()===query)) continue
    } else if (![name+' '+u.title+' '+u.credit,address,ref?.label].some(v=>v?.toLowerCase().includes(query))) continue
    const id=verse?'opening/'+ref!.sid:seriesId(data,u)
    const group=groups.get(id)??{
      id,layer:'writings',label:verse?address:name,kind:verse?'scripture':'collection',total:0,refs:[]
    } satisfies SourceTopic
    const label=verse?name+' · '+u.title:u.title+(address?' · '+address:'')
    group.total++
    group.refs.push({...(u.voice?.author?{author:u.voice.author}:{}),...(ref&&address?{book:address.replace(/ \d+:.*/,'')}:{}),kind:'fathers',label,hash:writingId(u),detail:verse?'Opening address':'In this collection'})
    groups.set(id,group)
  }
  return [...groups.values()]
}
