import type {Reading} from './figure-sky'
import type {SourceReading} from './source-sky'
import type {Connection} from './connections'

export type Facet=[string,string|undefined]
export function bookOf(label:string){
  return label.match(/(?:^| · )([^·]+?) \d+:\d+/u)?.[1]?.trim()
}
export function facets(r:Reading|SourceReading,c?:Connection):Facet[]{
  const pairs:Facet[]=[]
  if('kind' in r){
    pairs.push(['Book',r.group?.[0]??r.book],['Edition',r.section?.[1]],['Author',r.author])
    for(const work of r.works??[])pairs.push(['Work',work])
  }else if(!c){
    pairs.push(['Book',bookOf(r.label)],['Source',r.credit],['Match',r.detail])
  }
  if(c){
    for(const [label] of c.passages)pairs.push(['Book',bookOf(label)])
    if(c.byline)pairs.push(['Author',c.byline])
    const author=c.figure?c.citation.split(' · ')[0]:c.title.split(' · ')[2]
    if(c.kind==='fathers'&&author&&c.citation.startsWith(author+' · '))pairs.push(['Author',author])
    pairs.push(['Theme',c.theme],['Reading',c.category],['Collection',c.group],['Feast',c.observance?.feast],['Rite',c.observance?.rite],['Word',c.lemma])
  }
  return pairs
}

// A reading can belong to several clusters, but counts once in each.
// Preserve source order and object identity for the map, list and evidence.
export function clusters<T>(rows:T[],tags:(r:T)=>Facet[]){
  const groups=new Map<string,Set<T>>()
  for(const row of rows)for(const [axis,label] of tags(row)){
    if(!label?.trim())continue
    const key=axis+' · '+label.trim()
    if(!groups.has(key))groups.set(key,new Set())
    groups.get(key)!.add(row)
  }
  return [...groups].filter(([,g])=>g.size>1&&g.size<rows.length).sort(([a],[b])=>a.localeCompare(b,'en'))
}
export function clusterPicker<T>(key:string,rows:T[],tags:(r:T)=>Facet[],refresh:()=>void,requested?:string){
  const menu=document.getElementById('cluster') as HTMLSelectElement
  const value=requested??(menu.dataset.scope===key?menu.value:'')
  menu.dataset.scope=key
  const groups=clusters(rows,tags)
  menu.hidden=!groups.length
  menu.replaceChildren(new Option('All clusters · '+rows.length,''))
  let selection:T[]|undefined
  for(const [name,g] of groups){
    menu.add(new Option(name+' ('+g.size+')',name,false,name===value))
    if(name===value)selection=[...g]
  }
  menu.onchange=refresh
  return selection??rows
}
