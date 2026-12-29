import {presentHistory} from './saints'
import { findWriting, isOpening } from './journeys'
import { action, tag } from './guide'
import { readHistory, historyView, type Archive, type Unit, type ReceptionLink } from './history'
import { reference } from './places'
import type { Reader } from './reader'
import { checked, type Scripture } from './scripture'
import book from './incarnation.json'
import voices from './voices-pin.json'
import pin from './history-pin.json'
import type { MapSource } from './reception'
import { writingId, seriesId } from './writing-sky'
import './history.css'
import {extend,early,released} from './early'

export async function loadUnit(unit:Unit,signal:AbortSignal){
  if(unit.paragraphs.length)return
  if(!unit.body)throw Error('Missing text')
  const path=unit.digest===book.sha256?'./incarnation-':unit.voice?'./voices/':'./history/'
  unit.paragraphs=await checked<string[]>(path+unit.body+'.json',unit.body,signal)
}

export function historyReader(scripture:Scripture,open:(hash:string)=>void,map:MapSource) {
  const release=document.querySelector<HTMLMetaElement>('meta[name="history-release"]')?.content
  const published=release===pin.directory && new URLSearchParams(location.search).get('history')!=='local'
  let task:AbortController|undefined
  const cancel=()=>{ task?.abort(); task=undefined }
  let archive:Awaited<ReturnType<typeof readHistory>>|undefined
  let partial=false
  async function directory(signal:AbortSignal) {
    if (!published) throw Error('Unpublished collection')
    if (archive && !partial) return archive
    const data=await checked<Archive>('./history/index-'+pin.directory+'.json',pin.directory,signal)
    if (data.version!==1 || !scripture.listings.some(e=>e.source.id===data.edition && e.source.snapshot===data.snapshot))
      throw Error('Edition unavailable')
    if(document.querySelector('meta[name="incarnation-release"]')?.getAttribute('content')===book.sha256){
      const period=data.periods.length
      data.periods.push({name:book.author,kind:'reception',dates:[]})
      data.units.push({title:book.title,period,credit:book.credit,volume:204,section:'vii.ii',number:1,
        url:book.source,paragraphs:[],digest:book.sha256,body:book.sha256,ref:null,compared:false,conflict:null})
    }
    if(document.querySelector('meta[name="voices-release"]')?.getAttribute('content')===voices.directory){
      try {
        const extra=await checked<{bulk:string,units:Archive['units']}>('./voices/'+voices.directory+'.json',voices.directory,signal)
        data.voiceBulk=extra.bulk
        const groups=new Map<string,number>()
        for(const unit of extra.units){
          const v=unit.voice!
          const name=v.group+' · '+v.author
          if(!groups.has(name)){
            groups.set(name,data.periods.length)
            data.periods.push({name,kind:'reception',dates:[]})
          }
          unit.period=groups.get(name)!
          data.units.push(unit)
        }
      } catch {
        signal.throwIfAborted()
        data.voicesMissing=true
      }
    }
    if (released()) {
      try {
        const extra=await early()
        signal.throwIfAborted()
        extend(data,extra)
      } catch {
        signal.throwIfAborted()
        // Preserve access to H16 and retry missing directories on the next request.
        data.earlyMissing=true
        partial=true
        return archive=presentHistory(data)
      }
    }
    partial=!!data.voicesMissing
    return archive=presentHistory(data)
  }
  function show(root:HTMLElement,r?:Reader,id?:string,line=0,returnGroup?:()=>void,journey?:ReceptionLink) {
    cancel()
    const active=new AbortController()
    task=active
    const {signal}=active
    const host=tag('div')
    root.replaceChildren(host)
    if (published && !archive) {
      const state=tag('p','Opening History and the Fathers…')
      state.setAttribute('role','status')
      host.append(state)
      void directory(signal).then(()=>{
        if (signal.aborted || !host.isConnected) return
        show(root,r,id,line,returnGroup,journey)
      }).catch(()=>{
        if (signal.aborted || !host.isConnected) return
        state.textContent='History could not be verified. You can still read Scripture.'
        host.append(action('Retry History',()=>show(root,r,id,line,returnGroup,journey)))
      })
      return
    }
    if (archive) {
      const place=r?.place
      const selection=r && place?{
        edition:r.edition.source.id,snapshot:r.edition.source.snapshot,label:reference(r.editions,place),
        ids:new Set((place.verse===null?r.chapter.verses:r.chapter.verses.slice(place.verse,(place.end??place.verse)+1)).map(v=>v.id))
      }:undefined
      if (!published) root.prepend(action('Remove local history',()=>{archive=undefined;show(root,r);root.querySelector('input')?.focus()}))
      const data=archive
      const initial=id?findWriting(data,id.split('#')[0]!):undefined
      if(id && (!initial || (selection && !isOpening(data,initial,selection)))){
        host.append(tag('p','This writing is unavailable for this selection.'),action('Browse History',()=>show(root,r)))
        if(returnGroup) host.append(action('Back to writing group',returnGroup))
        return
      }
      const extra=data.units.find(u=>u.digest===book.sha256)
      const loadBook=async()=>{
        if(extra && !extra.paragraphs.length)
          extra.paragraphs=await checked<string[]>('./incarnation-'+book.sha256+'.json',book.sha256,signal)
      }
      historyView(host,data,open,selection,published?async unit=>{
        if(unit)return loadUnit(unit,signal)
        else {
          await loadBook()
          const full=await checked<Archive>('./history/collection-'+pin.sha256+'.json',pin.sha256,signal)
          if(data.voiceBulk){
            const texts=await checked<Record<string,string[]>>('./voices/'+data.voiceBulk+'.json',data.voiceBulk,signal)
            for(const u of data.units)if(u.voice)u.paragraphs=texts[u.body!]!
          }
          // The pinned directory is derived from these units in the same order.
          full.units.forEach((u,i)=>{data.units[i]!.paragraphs=u.paragraphs})
        }
      }:undefined,initial,
        published?u=>map('writings','',seriesId(data,u),writingId(u)):undefined,Number(id?.split('#')[1]),line,returnGroup,journey)
      return
    }
    const field=tag('input')
    field.type='file'
    field.accept='.html'
    field.setAttribute('aria-label','Open Empyreum-History.html')
    const status=tag('p')
    status.setAttribute('role','status')
    host.append(tag('p','Open Empyreum-History.html to read the private collection and explore the timeline. The file stays in this tab until you remove it or reload.'),field,status)
    field.onchange=async()=>{
      const file=field.files?.[0]
      if (!file) return
      field.disabled=true
      status.textContent='Checking the collection…'
      try {
        if (file.size>32*1024*1024) throw Error()
        // Treat the wrapper as plain text. Never run imported scripts.
        const text=await file.text()
        const marker='<script type="application/json" id="history-data">'
        const i=text.indexOf(marker),j=text.indexOf('</script>',i+marker.length)
        if (i<0 || j<0) throw Error()
        const verified=await readHistory(text.slice(i+marker.length,j))
        if (signal.aborted || !host.isConnected || !host.closest('dialog[open]')) return
        archive=presentHistory(verified)
        show(root,r)
      } catch {
        field.value=''
        field.disabled=false
        status.textContent='This file is damaged or from a different release. Choose the original review file.'
      }
    }
  }
  const sky=published?{directory,read:(root:HTMLElement,id:string,back?:()=>void,line=0)=>show(root,undefined,id,line,back)}:undefined
  return {show,cancel,published,sky,available:()=>published || !!archive}
}
