import {action,external,select,tag} from './guide'
import dates from './feast-dates.json'
import type {Packet} from './supplement'

type Span={reference:string,ids:string[]}
type Entry={pair:string,date:string,rite:string,service:string,note:string,area:string,
  selected:Span[][][],allowedTimes:Record<string,string[]>}
type Study={edition:string,snapshot:string,entries:Entry[]}
type Source=typeof dates.groups[number]['dates'][number]
let study:Study|undefined
let selected=0

export function target(s:Span,data:Study){
  const ids=s.ids
  return ['#v1',data.edition,data.snapshot,...(ids.length===1?['v',ids[0]]:['r',ids[0],ids.at(-1)])].join('/')
}
export function matchesDate(r:Entry,s:Source){
  return r.date===s.date&&r.rite===s.rite&&r.area===s.area
}
export async function verifyStudy(bytes:ArrayBuffer,packet:Pick<Packet,'edition'|'snapshot'>):Promise<Study>{
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  if(!dates.accepted.includes(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')))throw Error()
  const data:Study=JSON.parse(new TextDecoder().decode(bytes))
  if(data.edition!==packet.edition||data.snapshot!==packet.snapshot)throw Error()
  return data
}

export function feastComparison(packet:Packet){
  const box=tag('details')
  box.className='feastCompare'
  const heading=tag('summary','Compare feasts · '+dates.year)
  const pick=select('Feast comparison')
  dates.groups.forEach(g=>pick.add(new Option(g.title,g.key)))
  pick.selectedIndex=selected
  const note=tag('p'),rows=tag('div'),status=tag('p')
  status.role='status'
  const input=tag('input')
  input.type='file'
  input.accept='.json,application/json'
  input.setAttribute('aria-label','Open the local reading set')
  const clear=action('Remove reading set',()=>{
    study=undefined
    input.value=''
    render()
    status.textContent='Local readings removed.'
    input.focus()
  })
  input.onchange=async()=>{
    const file=input.files?.[0]
    if(!file)return
    input.disabled=true
    clear.disabled=true
    try{
      if(file.size>256*1024)throw Error()
      const next=await verifyStudy(await file.arrayBuffer(),packet)
      if(!box.isConnected)return
      study=next
      render()
    }catch{
      status.textContent='Unrecognised file or edition. Choose the original Empyreum-2027.json file.'
    }finally{input.disabled=false;clear.disabled=false;input.value=''}
  }
  function display(parent:HTMLElement,r:Entry,data:Study){
    parent.append(tag('h4',r.service))
    for(const slot of r.selected){
      const line=tag('p')
      slot.forEach((option,i)=>{
        if(i)line.append(tag('em',' or '))
        option.forEach((span,j)=>{
          if(j)line.append(tag('em',' then '))
          line.append(external(span.reference,target(span,data)))
          const times=r.allowedTimes[span.reference]
          if(times)line.append(' ('+times.join(' or ')+' only)')
        })
      })
      parent.append(line)
    }
    if(r.note)parent.append(tag('p',r.note))
  }
  function render(){
    selected=pick.selectedIndex
    const group=dates.groups[selected]!
    note.textContent=group.note
    clear.hidden=!study
    input.hidden=!!study
    status.textContent=study?study.entries.length+' local selections · WEB British. Alternatives are separated by “or”. Read sections joined by “then” in order.':'Showing public dates and source links.'
    rows.replaceChildren()
    for(const source of group.dates){
      const item=tag('div')
      item.className='feastDate'
      const date=new Date(source.date+'T12:00Z').toLocaleDateString('en-GB',{dateStyle:'long',timeZone:'UTC'})
      item.append(tag('small',source.rite+' · '+source.jurisdiction),tag('h3',source.feast+' · '+date))
      if(source.area)item.append(tag('strong',source.area))
      const link=tag('p')
      link.append(external('Official calendar',source.source))
      item.append(link)
      if(study){
        for(const r of study.entries.filter(r=>r.pair===group.key&&matchesDate(r,source)))display(item,r,study)
      }else{
        for(const c of packet.calendar)for(const s of c.services){
          if(!s.id||s.date!==source.date||c.rite!==source.rite)continue
          item.append(external('In Empyreum · '+s.name,'?year&service='+encodeURIComponent(s.id)))
        }
      }
      rows.append(item)
    }
  }
  pick.onchange=render
  box.append(heading,tag('p','Selected US Roman and Orthodox Church in America observances. These are feast dates, not service times. Links open in new tabs.'),
    pick,note,tag('small','Optional · Open Empyreum-2027.json for additional readings in this tab. The file stays on this device until removed or the page reloads.'),
    input,clear,status,rows)
  render()
  return box
}
