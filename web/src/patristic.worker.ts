import {paragraphMatch,type TextJob,type TextResult} from './patristic-query'
import type {Archive} from './history'

// Keep parsing, verification and the paragraph scan off the reader's main thread.
self.onmessage=async({data:job}:{data:TextJob})=>{
  const result:TextResult={total:0,works:0,hits:[]}
  try{
    const find=paragraphMatch(job.phrase)
    if(!find)throw Error()
    const lines=new Map<string,string[]>()
    if(job.kind!=='inline'){
      const bytes=job.bytes!
      const sha=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
      if(Array.from(sha,b=>b.toString(16).padStart(2,'0')).join('')!==job.sha)throw Error()
      const raw=JSON.parse(new TextDecoder().decode(bytes))
      if(job.kind==='history'){
        for(const u of (raw as Archive).units)lines.set(u.digest,u.paragraphs)
      }else if(job.kind==='voices'){
        for(const b of job.bodies)lines.set(b.digest,raw[b.body!])
      }else lines.set(job.sha,raw)
    }
    for(const item of job.bodies){
      const text=lines.get(item.digest)??item.paragraphs
      if(!text?.length)throw Error()
      let found=false
      for(let i=0;i<text.length;i++){
        const snippet=find(text[i]!)
        if(!snippet)continue
        if(!found){result.works++;found=true}
        result.total++
        if(result.hits.length<500)result.hits.push({digest:item.digest,line:i+1,snippet})
      }
    }
    self.postMessage(result)
  }catch{self.postMessage({failed:true})}
}
