import {parseRoute,resolve} from './places'
import type {Place} from './reader'
import type {Scripture} from './scripture'

export async function excerpt(s:Scripture,id:string,signal:AbortSignal,place?:Place){
  if(!place){
    const route=parseRoute(id)
    if(!route)return ''
    const i=s.listings.findIndex(e=>e.source.id===route.id&&e.source.snapshot===route.snapshot)
    if(i<0)return ''
    await s.index(i,signal)
    place=resolve(s.editions,id)??undefined
  }
  if(!place)return ''
  await s.read(place,signal)
  const verses=s.editions[place.edition]!.books[place.book]!.chapters[place.chapter]!.verses
  const text=(place.verse===null?verses.find(v=>v.kind!=='publisher-note'):verses[place.verse])?.text??''
  return text.length>125?text.slice(0,124).replace(/\s+\S*$/,'')+'…':text
}

// Defer chapter reads until the camera settles. Never show an old response
// beneath a newly selected address.
export function preview(node:HTMLButtonElement,load:(id:string,signal:AbortSignal)=>Promise<string>,open:(id:string)=>void){
  let key='',timer=0,request:AbortController|undefined
  // On touch, a newly revealed preview can receive the synthetic click
  // from the double-tap on the canvas. Accept a fresh press or keyboard use.
  let pressed=''
  node.onpointerdown=()=>{pressed=key}
  node.onpointercancel=()=>{pressed=''}
  node.onclick=e=>{
    if(key&&(!e.detail||pressed===key))open(key)
    pressed=''
  }
  return (id='',name='',detail='')=>{
    if(id===key&&node.title===name)return
    request?.abort();clearTimeout(timer)
    pressed='';key=id;node.title=name;node.hidden=!id
    node.textContent=name+(detail?' · '+detail:'')
    if(!id)return
    const {signal}=request=new AbortController()
    timer=window.setTimeout(async()=>{
      try{
        const text=await load(id,signal)
        if(!signal.aborted&&text)node.textContent=name+' · '+text
      }catch{ /* Keep the address and reading action available offline. */ }
    },160)
  }
}
