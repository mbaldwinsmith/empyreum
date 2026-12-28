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

export type PassageHit={digest:string,line:number,snippet:readonly [string,string,string]}
export type TextJob={
  phrase:string
  bodies:{digest:string,body?:string,paragraphs?:string[]}[]
  kind:'history'|'voices'|'single'|'inline'
  sha:string
  bytes?:ArrayBuffer
}
export type TextResult={hits:PassageHit[],total:number,works:number,failed?:boolean}
