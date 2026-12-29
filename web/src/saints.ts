import names from './saints.v1.json'
import type {Guide} from './guide'
import type {Connection} from './connections'
import type {Archive} from './history'
import type {Packet} from './supplement'

// Display vocabulary only. Never pass Scripture, transcriptions, work titles,
// search clauses, literal name matches, routes or identifiers through these functions.
const figures=new Set(names.figures)
const mary='The Blessed Virgin Mary'
export function figureName(id:string,name:string){
  if(id==='mary')return mary
  if(id==='joseph')return 'St Joseph · husband of the Blessed Virgin Mary'
  if(id==='joseph-egypt')return 'St Joseph · son of St Jacob'
  if(id==='mary-mark')return 'St Mary · mother of St John Mark'
  return figures.has(id)?'St '+name:name
}

function matcher(list:string[]){
  const alternatives=[...new Set(list)].sort((a,b)=>b.length-a.length)
    .map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')
  return new RegExp('“[^”]*”|"[^"]*"|(?<![\\p{L}-])(?:'+alternatives+')(?![\\p{L}-])','gu')
}
const authors=matcher(names.writers)
const voices=matcher([...names.writers,'Alexander','Macrina','Peter','Gregory','Dionysius'])
const prose=matcher([...names.writers,...names.editorial,'The Virgin Mary','the Virgin Mary'])
function titled(name:string,index:number,text:string){
  const before=text.slice(0,index),after=text.slice(index+name.length)
  if(name.startsWith('“')||name.startsWith('"')||/\b(?:St\.?|Saint|Saints|Virgin|Pseudo|New|new|last|second|First|Second|Nativity|Christmas|Easter|[123]) $/.test(before))return name
  if(/^ \d/.test(after)&&!names.writers.includes(name))return name
  if(name.endsWith(' Virgin Mary'))return name.replace('Virgin','Blessed Virgin')
  if(name==='Aquinas')return 'St Thomas Aquinas'
  if(name.startsWith('Pope '))return 'Pope St '+name.slice(5)
  if(name==='Mary'&&/^ (?:H\. Allies|Hansbury)/.test(after))return name
  if(name==='John'&&/^ (?:Keith|Litteral|Gibb|Gwynn|Henry(?! Newman))/.test(after))return name
  // Gospel and book references, including abbreviated parallels without chapter numbers.
  if(/^(John|Luke|Matthew|Mark|Daniel|Isaiah|Jeremiah|Micah|Ezekiel)$/.test(name)){
    if(/\b(in|from|compare|alongside|printed|adjacent|surviving|within|closely follows|matches|as well as|gloss on|transcript of|reading of|with|parallel|recall|suggest|identify|pair|and) $/i.test(before)
        && !/^(?:[’']s| to Cyprus| Mark| of Damascus| Chrysostom| the Baptist|, who)/.test(after)
        && !/\b(Peter|Andrew|Mary|Job|Moses|Elijah|Abraham) and $/.test(before))return name
    if(/^ (?:is (?:an? |the )|notes\b|references\b|supplies (?:an? |the Jordan)|offers a mission|commentary|selection|setting)/.test(after))return name
  }
  if(name==='Philip'&&text.includes('Herod'))return name
  if(name==='Barnabas'&&/^ reads prophetic questions/.test(after))return name
  return 'St '+name
}

export const writer=(value:string)=>value.replace(authors,titled)
export const editorial=(value:string)=>value
  .replace(/^The Joy of the Unborn John$/,'The Joy of John in the Womb')
  .replace(prose,titled)
  .replace(/(?<!St )\bSaul(?= and St Paul|’s preaching| praying)|(?<=St Barnabas and )Saul\b/g,'St Saul')
  .replace(/(?<!St )Simon as St Peter/,'St Simon as St Peter')
export const nameQuery=(value:string)=>value.trim().replace(/^(?:saint|st\.?)\s+/i,'').replace(/^the virgin mary$/i,'Virgin Mary')

// A bibliographical locator may contain a translator, a printed book name
// or a work title. Limit the changes to the attribution and known full names.
function citation(value:string){
  const [by,...rest]=value.split(' · ')
  return [writer(by!).replace(/traditionally (Clement|Cyril|Hippolytus)\b/,'traditionally St $1')
    .replace(/attributed to Hippolytus/,'attributed to St Hippolytus'),
    ...rest.map(s=>s.replace(/(?<!St )\bJohn Henry Newman\b/g,'St John Henry Newman'))].join(' · ')
}

export function presentConnection(c:Connection){
  // Reflection cards carry their own reviewed titles, including figurative names.
  if(c.reflection||c.sky||c.group==='Selected writings')return
  c.title=editorial(c.title)
  c.group=editorial(c.group)
  c.claim=editorial(c.claim)
  if(c.context)c.context=editorial(c.context)
  if(c.theme)c.theme=editorial(c.theme)
  c.citation=citation(c.citation)
  for(const row of c.sources??[])row[0]=citation(row[0])
  return c
}

export function presentGuide(g:Guide){
  g.credits=g.credits.map(writer)
  for(const row of g.layers.searches){
    row[2]=row[1]==='persons'?figureName(row[0],row[2]):editorial(row[2])
  }
  for(const row of Object.values(g.layers.cards))row[1]=writer(row[1])
  for(const trail of g.trails)for(const c of trail.cards){
    c.title=editorial(c.title)
    c.body=editorial(c.body)
    for(const link of c.links)link[0]=writer(link[0])
  }
}

export function presentHistory(data:Archive){
  for(const period of data.periods){
    if(period.kind!=='reception')continue
    period.key??=period.name
    const [by,...work]=period.name.split(' · ')
    period.name=[writer(by!),...work].join(' · ')
  }
  for(const u of data.units)if(u.voice){
    const v=u.voice
    v.author=v.author.replace(voices,titled)
    v.flags=v.flags.map(flag=>flag.replace(voices,titled))
    data.periods[u.period]!.name=v.group+' · '+v.author
  }
  return data
}

export function presentFathers(data:Packet){
  for(const t of data.texts)t.credit=writer(t.credit).replace(/about (Polycarp|Ignatius)/,'about St $1')
  return data
}
