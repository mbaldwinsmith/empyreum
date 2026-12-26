import { action, tag } from './guide'
import { browseSources, type Reception } from './reception'
import { reference } from './places'
import type { Reader } from './reader'
import type { Scripture } from './scripture'
import './reception.css'

// A pin permits local inspection only. No third-party data ships in the reader.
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
  return data
}

export function sourcePanel(scripture:Scripture,open:(hash:string)=>void) {
  let data:Reception|undefined
  function show(root:HTMLElement,r?:Reader) {
    const host=tag('div')
    root.replaceChildren(host)
    if (!data) {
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
          if (!host.isConnected) return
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
      browseSources(host,data,open,{label:reference(r.editions,r.place),limit:new Set(verses.map(v=>v.id))})
    } else {
      browseSources(host,data,open)
      if (r) host.prepend(tag('p','This index compares printed addresses in '+data.editionName+' only. Showing all entries.'))
    }
    root.prepend(action('Remove local index',()=>{
      data=undefined
      show(root,r)
      root.querySelector('input')?.focus()
    }))
  }
  return {show,loaded:()=>!!data}
}
