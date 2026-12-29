import {parseRoute} from './places'
import type {Shelf} from './storage'
import {action,tag} from './guide'
import {catalogue} from './connections'

export function validate(raw:string){
  const data=JSON.parse(raw)
  if(data?.format!=='empyreum-study-1' || !Array.isArray(data.marks) || !Array.isArray(data.notes) || !Array.isArray(data.paths))throw Error()
  const valid=(v:unknown)=>typeof v==='string' && v.length<=512 && !!parseRoute(v)
  if(data.marks.length+data.notes.length+data.paths.length>20000 || !data.marks.every(valid) ||
    !data.notes.every((n:unknown)=>Array.isArray(n) && n.length===2 && valid(n[0]) && typeof n[1]==='string' && n[1].trim()) ||
    !data.paths.every((v:unknown)=>typeof v==='string' && /^[0-9a-f]{64}$/.test(v)))throw Error()
  return data as {marks:string[],notes:[string,string][],paths:string[]}
}
export function backup(root:HTMLElement,shelf:Shelf,refresh:()=>void){
  const box=tag('details')
  box.append(tag('summary','Saved connections and backup'),tag('p','Stored in this browser. Saved connections require the published edition online. A backup contains private notes, bookmark addresses and saved connection IDs in plain text. Store it privately.'))
  const items=catalogue()
  const paths=tag('div')
  function render(){
    paths.replaceChildren()
    for(const item of items){
      const label=tag('label')
      const check=tag('input')
      check.type='checkbox'
      check.checked=shelf.paths.has(item.revision)
      check.onchange=async()=>{
        await shelf.savePath(item.revision,check.checked)
        status.textContent=shelf.persistent?'Saved on this device.':'Session only.'
      }
      const link=tag('a','Open')
      link.setAttribute('aria-label','Open '+item.title)
      link.href='?view=connections&id='+encodeURIComponent(item.id)
      label.append(check,' '+item.title+' ')
      const line=tag('div')
      line.append(label,link)
      paths.append(line)
    }
  }
  const status=tag('p')
  status.setAttribute('role','status')
  const save=action('Export study backup',async()=>{
    let text:string
    try{
      text=JSON.stringify({format:'empyreum-study-1',...await shelf.snapshot()})
    }catch{status.textContent='Could not read saved study data. Please try again.';return}
    const blob=new Blob([text],{type:'application/json'})
    try{validate(text);if(blob.size>8000000)throw Error()}catch{status.textContent='Too much data for one backup.';return}
    const a=tag('a')
    a.href=URL.createObjectURL(blob)
    a.download='Empyreum-study.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  })
  const file=tag('input')
  file.type='file'
  file.accept='.json'
  file.setAttribute('aria-label','Restore study backup')
  file.onchange=async()=>{
    const f=file.files?.[0]
    if(!f)return
    file.disabled=true
    try{
      if(f.size>8000000)throw Error()
      const data=validate(await f.text())
      if(!box.isConnected || !confirm('Merge '+data.marks.length+' bookmarks, '+data.notes.length+' notes and '+data.paths.length+' connection IDs? Existing notes take priority. Unavailable editions stay hidden.'))return
      await shelf.mergeStudy(data)
      if(box.isConnected)refresh()
    }catch{status.textContent='Unable to restore this backup. Choose an Empyreum study JSON file up to 8 MB.'}
    finally{file.disabled=false;file.value=''}
  }
  render()
  box.append(save,tag('p','Restore a backup on this device'),file,status,tag('h3','Keep connections'),paths)
  root.append(box)
}
