import type {Plan} from "./query-plan"
// Phrase matching stays inside a single paragraph. Returned snippets use source offsets.
export function paragraphMatch(query:string){
  const tokens=query.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu)
  if(!tokens)return
  const sep='[^\\p{L}\\p{N}\\p{M}]+'
  const pattern=new RegExp('(?<![\\p{L}\\p{N}\\p{M}])'+tokens.join(sep)+'(?![\\p{L}\\p{N}\\p{M}])','iu')
  return (source:string)=>{
    const line=source.normalize('NFC')
    const hit=pattern.exec(line)
    if(!hit)return
    const start=Math.max(0,hit.index-68),end=hit.index+hit[0].length
    return [(start?'…':'')+line.slice(start,hit.index),hit[0],line.slice(end,end+100)+(line.length>end+100?'…':'')] as const
  }
}

export type PassageHit={digest:string,line:number,rank:number,snippet:readonly [string,string,string]}
export type TextJob={
  plan:Plan
  save:boolean
  cached?:{postings:string,checksum:string}
  bodies:{digest:string,body?:string,paragraphs?:string[]}[]
  kind:'history'|'voices'|'single'|'inline'
  sha:string
  bytes?:ArrayBuffer
}
export type TextResult={hits:PassageHit[],total:number,works:number,failed?:boolean,reused?:boolean,saved?:boolean,storageError?:boolean}

// Prefer nearby terms, then earlier occurrences and more focused paragraphs.
// This score estimates search relevance only, never authority.
export function relevance(length:number,positions:number[]){
  const first=Math.min(...positions)
  const spread=Math.max(...positions)-first
  const proximity=positions.length>1?Math.round(45/(1+spread/80)):0
  return proximity+(first===0?35:first<80?20:0)+Math.round(35/(1+length/350))
}
