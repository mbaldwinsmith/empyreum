import pin from './early-pin.json'
import type { Packet } from './supplement'
import type { Archive } from './history'
import { checked } from './scripture'

export const released=()=>document.querySelector<HTMLMetaElement>('meta[name="early-release"]')?.content===pin.sha256
let pending:Promise<Packet>|undefined
export function early() {
  return pending??=checked<Packet>('./early-'+pin.sha256+'.json',pin.sha256,new AbortController().signal)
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
