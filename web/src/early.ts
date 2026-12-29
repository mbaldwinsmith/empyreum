import {presentFathers} from './saints'
import {catalogue} from './connections'
import pin from './early-pin.json'
import type { Packet } from './supplement'
import type { Archive } from './history'
import { checked } from './scripture'

export const released=()=>document.querySelector<HTMLMetaElement>('meta[name="early-release"]')?.content===pin.sha256
let pending:Promise<Packet>|undefined
export function early() {
  return pending??=checked<Packet>('./early-'+pin.sha256+'.json',pin.sha256,new AbortController().signal)
    .then(data=>{
      const uses=new Map<string,Packet['calendar'][number]>()
      for(const c of catalogue()){
        const o=c.observance
        if(!o)continue
        const key=o.rite+' · '+o.date.slice(0,4)
        if(!uses.has(key))uses.set(key,{rite:o.rite==='OCA'?'Byzantine':o.rite==='USCCB'?'Roman':'Anglican',
          jurisdiction:key,basis:'Published civil dates · selected Gospel references only',
          cycle:o.rite==='Church of England'?'Common Worship · Year B':'Selected dates only',services:[]})
        uses.get(key)!.services.push({id:c.id,date:o.date,feast:o.feast,name:o.name,type:c.context??'',url:c.source,
          passages:[{role:c.claim.includes(' or ')?'Choose one Gospel':c.passages.length>1?'Read both parts in order':'Gospel',
            links:c.passages.map(([label,hash])=>({label,hash}))}]})
      }
      for(const use of uses.values()){
        use.services.sort((a,b)=>a.date.localeCompare(b.date))
        data.calendar.push(use)
      }
      return presentFathers(data)
    })
    .catch(error=>{pending=undefined;throw error})
}

export function extend(data:Archive,packet:Packet) {
  if (packet.edition!==data.edition || packet.snapshot!==data.snapshot) throw Error('Different edition')
  const period=data.periods.length
  data.periods.push({kind:'reception',name:'Apostolic Fathers',dates:[]})
  packet.texts.forEach((t,i)=>{
    const first=t.links[0]!
    data.units.push({period,title:t.title,credit:t.credit,number:i+1,volume:t.volume,section:t.section,
      anf:t.links,url:first.url,digest:first.digest,paragraphs:t.lines,ref:null,conflict:null,compared:false})
  })
}
