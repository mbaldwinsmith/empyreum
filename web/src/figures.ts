import {figureName,editorial,nameQuery} from './saints'
import routes from './figure-routes.json'
import {fold} from './discover'
import {checked,directory,type Scripture} from './scripture'
import {resolve} from './places'
import type {Connection} from './connections'

export type Person=typeof routes.people[number]
export type Scene=Person['paths'][number]
export const people=new Map<string,Person>(routes.people.map(p=>[p.id,{
  ...p,name:figureName(p.id,p.name),aliases:[p.name,...p.aliases],
  groups:p.groups.map(editorial),themes:p.themes.map(editorial),
  paths:p.paths.map(path=>({...path,title:editorial(path.title)}))
}]))
export const available=(s:Scripture)=>s.listings.findIndex(l=>l.source.id===routes.edition&&l.source.snapshot===routes.snapshot)
export function pathHash(path:Scene){
  const suffix=path.first===path.last?'v/segment:'+path.first:'r/segment:'+path.first+'/segment:'+path.last
  return '#v1/'+routes.edition+'/'+routes.snapshot+'/'+suffix
}
export const literal=(p:Person)=>p.id.startsWith('name/')
export function findPeople(query:string){
  const term=fold(nameQuery(query))
  function rank(p:Person){
    const name=fold(nameQuery(p.name))
    if(name===term)return 5
    if(p.aliases.some(a=>fold(a)===term))return 4
    if(name.startsWith(term))return 3
    return name.includes(term)?2:1
  }
  return [...people.values()].filter(p=>[p.name,...p.aliases].some(n=>fold(n).includes(term)))
    .sort((a,b)=>rank(b)-rank(a))
}
export function canTrace(q:string){
  return /^[\p{L}][\p{L}’' -]{1,49}$/u.test(q.trim())&&!findPeople(q).some(p=>literal(p)&&fold(p.name)===fold(q))
}
// An exact name is a text search. It never adds a reviewed identity to the catalogue.
export async function traceName(s:Scripture,name:string,signal:AbortSignal){
  const i=available(s),listing=s.listings[i]!
  if(!canTrace(name)||!listing)return
  const [texts]=await Promise.all([checked<string[][]>(directory(listing)+'search.json',listing.search,signal),s.index(i,signal)])
  const term=fold(name)
  const hasName=new RegExp('(?:^|[^\\p{L}])'+term+'(?:$|[^\\p{L}])','u')
  const paths:Scene[]=[]
  let n=0
  for(const book of s.editions[i]!.books)for(const chapter of book.chapters){
    const lines=texts[n++]!
    chapter.verses.forEach((v,j)=>{
      if(v.kind!=='text'||!hasName.test(fold(lines[j]!)))return
      const id=v.id.slice('segment:'.length)
      paths.push({first:id,last:id,title:'Name match',label:book.name+' '+chapter.label+':'+v.label})
    })
  }
  if(!paths.length)return
  const person={id:'name/'+term,name:name.trim(),aliases:[],paths,themes:[],groups:[]}
  people.set(person.id,person)
  return person
}
export function branches(p:Person,s:Scripture,records:Connection[]){
  const ids=new Map<string,string>()
  for(const path of p.paths){
    const place=resolve(s.editions,pathHash(path))
    if(!place||place.verse===null)continue
    const ch=s.editions[place.edition]!.books[place.book]!.chapters[place.chapter]!
    for(const v of ch.verses.slice(place.verse,(place.end??place.verse)+1))ids.set(v.id,path.label)
  }
  const overlap=(c:Connection)=>c.passages.flatMap(([,hash,segments])=>s.match(hash)===available(s)?segments:[]).find(id=>ids.has(id))
  const groups=records.filter(c=>c.kind==='fathers'&&
    (c.figure===p.id||p.groups.some(group=>c.group===group||c.theme===group)))
  const typed=records.filter(c=>!groups.includes(c)&&(c.figure===p.id||p.themes.includes(c.title.replace(/^\d+\s+/,''))))
  const shared=records.filter(c=>!typed.includes(c)&&!groups.includes(c)&&overlap(c))
  const priority=(c:Connection)=>c.figure===p.id?0:overlap(c)?1:2
  const order=(a:Connection,b:Connection)=>priority(a)-priority(b)
  const reason=(c:Connection)=>{
    const v=overlap(c)
    if(c.figure===p.id&&c.kind==='fathers')return c.citation.split(' · ')[0]+' · '+c.passages[0]?.[0]
    if(typed.includes(c))return c.figure===p.id?'Typology · '+c.passages[0]?.[0]:c.category+' · Related theme'
    if(groups.includes(c))return v?c.group+' · '+ids.get(v):'Related theme only · '+c.group
    return v?'Shared passage only · '+ids.get(v):c.category
  }
  return {ids,typology:typed.sort(order),
    tradition:[...groups.sort(order),...shared.filter(c=>c.kind==='fathers')],
    worship:shared.filter(c=>c.kind==='worship'),reason}
}
