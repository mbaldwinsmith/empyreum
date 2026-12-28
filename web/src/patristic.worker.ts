import {paragraphMatch,relevance,type TextJob,type TextResult,type PassageHit} from './patristic-query'
import {normal} from './query-plan'
import {storeRequest} from './device-index'
import type {Archive} from './history'

async function digest(bytes:ArrayBuffer){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
}
const stamp=(s:string)=>digest(new TextEncoder().encode(s).buffer)
const order=(a:PassageHit,b:PassageHit)=>b.rank-a.rank
self.onmessage=async({data:job}:{data:TextJob})=>{
  const result:TextResult={total:0,works:0,hits:[]}
  try{
    const {groups,excluded}=job.plan
    const rules=groups.map(g=>g.map(t=>paragraphMatch(t)!))
    const omit=excluded.map(t=>paragraphMatch(t)!)
    const lines=new Map<string,string[]>()
    let candidates:Set<number>|undefined
    if(job.kind!=='inline'){
      const bytes=job.bytes!
      if(await digest(bytes)!==job.sha)throw Error()
      const raw=JSON.parse(new TextDecoder().decode(bytes))
      if(job.kind==='history'){
        for(const u of (raw as Archive).units)lines.set(u.digest,u.paragraphs)
      }else if(job.kind==='voices'){
        for(const [key,text] of Object.entries(raw))lines.set(key,text as string[])
      }else lines.set(job.sha,raw)
      if(job.save||job.cached){
        let postings:Map<string,number[]>
        if(job.cached && await stamp(job.cached.postings)===job.cached.checksum){
          postings=new Map(JSON.parse(job.cached.postings))
          result.reused=true
        }else{
          postings=new Map()
          let i=0
          for(const text of lines.values()){
            for(const line of text)for(const word of normal(line)){
              const ids=postings.get(word)
              if(!ids)postings.set(word,[i])
              else if(ids.at(-1)!==i)ids.push(i)
            }
            i++
          }
          const serial=JSON.stringify([...postings])
          try{
            const space=await navigator.storage?.estimate?.().catch(()=>undefined)
            const encoded=new TextEncoder().encode(serial)
            if(space?.quota!==undefined && space.quota-(space.usage??0)<bytes.byteLength+encoded.byteLength)
              throw new Error('Insufficient storage')
            const checksum=await digest(encoded.buffer)
            await storeRequest(s=>s.put({key:job.sha,bytes,postings:serial,checksum}),true)
            result.saved=true
          }catch{result.storageError=true}
        }
        candidates=new Set<number>()
        for(const group of groups){
          const lists=group.flatMap(normal).map(word=>postings.get(word)??[]).sort((a,b)=>a.length-b.length)
          const rest=lists.slice(1).map(ids=>new Set(ids))
          for(const id of lists[0]??[])if(rest.every(set=>set.has(id)))candidates.add(id)
        }
      }
    }
    const ordinals=new Map([...lines.keys()].map((key,i)=>[key,i]))
    for(const item of job.bodies){
      const key=job.kind==='voices'?item.body!:item.digest
      const text=lines.get(key)??item.paragraphs
      if(!text?.length)throw Error()
      if(candidates&&!candidates.has(ordinals.get(key)!))continue
      let found=false
      for(let i=0;i<text.length;i++){
        const line=text[i]!
        let best:PassageHit|undefined
        for(const group of rules){
          const first=group[0]!(line)
          if(!first)continue
          const matches=[first,...group.slice(1).map(test=>test(line))]
          if(matches.some(match=>!match))continue
          const raw=line.normalize('NFC')
          const rank=relevance(raw.length,matches.map(match=>raw.indexOf(match![1])))
          if(!best||rank>best.rank)best={digest:item.digest,line:i+1,snippet:first,rank}
        }
        if(!best||omit.some(test=>test(line)))continue
        if(!found){result.works++;found=true}
        result.total++
        result.hits.push(best)
        if(result.hits.length>=1000){result.hits.sort(order);result.hits.length=500}
      }
    }
    result.hits.sort(order)
    result.hits.splice(500)
    self.postMessage(result)
  }catch{self.postMessage({failed:true})}
}
