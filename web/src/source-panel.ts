import {writer} from './saints'
import { action, tag } from './guide'
import { browseSources, type Reception, type MapSource } from './reception'
import { reference } from './places'
import type { Reader } from './reader'
import { checked, type Scripture } from './scripture'
import './reception.css'

import packet from './packet.json'

export async function verifyPacket(text:string,scripture:Scripture) {
  // Never render or run the wrapper. Only parse the original, byte-verified JSON.
  const marker='<script type="application/json" id="reception-data">'
  const start=text.indexOf(marker)
  const end=text.indexOf('</script>',start+marker.length)
  if (start<0 || end<0) throw Error('Missing index')
  const json=text.slice(start+marker.length,end)
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json))
  const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
  if (hash!==packet.sha256) throw Error('Index changed')
  const data:Reception=JSON.parse(json)
  if (data.version!==packet.version || !scripture.listings.some(e=>e.source.id===data.edition && e.source.snapshot===data.snapshot))
    throw Error('Unknown edition')
  data.authors=data.authors.map(writer)
  return data
}

export function sourcePanel(scripture:Scripture,open:(hash:string)=>void,map:MapSource,desert?:()=>void) {
  const release=document.querySelector<HTMLMetaElement>('meta[name="reception-release"]')?.content
  const published=release===packet.sha256 && new URLSearchParams(location.search).get('sources')!=='local'
  let data:Reception|undefined
  let task:AbortController|undefined
  function cancel() {
    task?.abort()
    task=undefined
  }
  async function load(signal:AbortSignal) {
    if (!published) throw Error('No published index')
    if (data) return data
    const pack=await checked<Reception>('./reception-'+release+'.json',release!,signal)
    if (pack.version!==packet.version || !scripture.listings.some(e=>e.source.id===pack.edition && e.source.snapshot===pack.snapshot))
      throw Error('Edition unavailable')
    pack.authors=pack.authors.map(writer)
    data=pack
    return pack
  }
  const sky=published?{load,map}:undefined
  function show(root:HTMLElement,r?:Reader) {
    cancel()
    const host=tag('div')
    root.replaceChildren(host)
    if(desert)root.prepend(action('Sayings of the Desert',desert))
    if (!data && published) {
      const active=new AbortController()
      task=active
      const state=tag('p','Opening the Scripture index and reading room…')
      state.setAttribute('role','status')
      host.append(state)
      void load(active.signal).then(()=>{
        if (active.signal.aborted || !host.isConnected) return
        show(root,r)
        root.querySelector('input')?.focus({preventScroll:true})
      }).catch(()=>{
        if (active.signal.aborted || !host.isConnected) return
        state.textContent='The index could not be verified. You can close this panel and keep reading.'
        host.append(action('Retry index',()=>show(root,r)))
      })
      return
    }
    if (!data) {
      const active=new AbortController()
      task=active
      const input=tag('input')
      input.type='file'
      input.accept='.html'
      input.className='sourceFile'
      input.setAttribute('aria-label','Choose the Empyreum source index')
      const state=tag('p')
      state.setAttribute('role','status')
      input.onchange=async()=>{
        const file=input.files?.[0]
        if (!file) return
        input.disabled=true
        try {
          if (file.size>8*1024*1024) throw Error('Large file')
          const pack=await verifyPacket(await file.text(),scripture)
          if (active.signal.aborted || !host.isConnected) return
          data=pack
          show(root,r)
          root.querySelector('button')?.focus()
        } catch {
          state.textContent='This file is damaged or belongs to a different release. Choose the original review file.'
          input.value=''
          input.disabled=false
        }
      }
      host.append(tag('p','Open your copy of Empyreum-Sources.html to explore the private index of Fathers, councils and Tradition. The file stays in this tab until you remove it or refresh.'),input,state)
      return
    }
    const matching=r?.edition.source.id===data.edition && r.edition.source.snapshot===data.snapshot
    if (r && matching) {
      const {verse,end}=r.place
      const verses=verse===null?r.chapter.verses:r.chapter.verses.slice(verse,(end??verse)+1)
      browseSources(host,data,open,{label:reference(r.editions,r.place),limit:new Set(verses.map(v=>v.id))},sky?.map)
    } else {
      browseSources(host,data,open,undefined,sky?.map)
      if (r) host.prepend(tag('p','This index compares printed addresses in '+data.editionName+' only. Showing all entries.'))
    }
    if (!published) root.prepend(action('Remove local index',()=>{
      data=undefined
      show(root,r)
      root.querySelector('input')?.focus()
    }))
  }
  return {sky,show,cancel,published,available:()=>published || !!data}
}
