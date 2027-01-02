import type {Connection} from './connections'
import {parallelKey} from './excerpts'
import type {Parallel} from './concordance'
import type {Archive} from './history'
import {writingLink} from './journeys'
import pin from './semantic-pin.json'

export const layers=['Mysteries','Figures & places','Liturgy','Tradition','Scripture','Living Catena']
export type Star={id:string,excerptKey?:string,name:string,layer:string,kind:string,category?:string,body:string[],links:[string,string][],segments:string[]}
export type Path={star:Star,why:string}
export function graph(items:Connection[],parallels:Parallel[],archive?:Archive){
  const stars=new Map<string,Star>()
  const paths=new Map<string,Map<string,string>>()
  const verses=new Map<string,Set<string>>()
  const units=new Map(archive?.units.map(u=>[u.digest,u]))
  const prefix=['#v1',pin.edition,pin.snapshot,''].join('/')
  let missing=0
  function connect(a:string,b:string,reason:string){
    if(a===b)return
    if(!paths.has(a))paths.set(a,new Map())
    paths.get(a)!.set(b,reason)
  }
  function passage(star:Star,label:string,hash:string,ids:string[]){
    if(!ids.length||!hash.startsWith(prefix))return
    const id='range/'+ids.join(',')
    if(!stars.has(id))stars.set(id,{id,name:label,layer:'Scripture',kind:'WEB British',segments:ids,
      body:['A shared verse shows where readings meet. It does not establish agreement or direct quotation.'],links:[['Read '+label,hash]]})
    connect(star.id,id,'Listed passage')
    connect(id,star.id,'Lists this passage')
    for(const v of ids){
      star.segments.push(v)
      if(!verses.has(v))verses.set(v,new Set())
      verses.get(v)!.add(star.id)
    }
  }
  for(const c of items){
    const layer=c.kind==='persons'?'Figures & places':c.kind==='worship'?'Liturgy':
      c.kind==='fathers'?'Tradition':c.kind==='scripture'?'Scripture':'Mysteries'
    const links:[string,string][]=[]
    if(c.observance)links.push(['Liturgical Year','?year&service='+encodeURIComponent(c.id)])
    const work=c.writing&&units.get(c.writing)
    if(work)links.push(['Open writing'+(c.section?' · see §'+c.section:''),writingLink(work)])
    if(c.lemma)links.push(['Greek lemma · '+c.lemma,'?words&edition=morphgnt-sblgnt&mode=lemma&q='+encodeURIComponent(c.lemma)])
    c.words.forEach((span,i)=>span.forEach(([word,url])=>links.push(['Span '+(i+1)+' · '+word,'?words'+url])))
    if(c.source)links.push(['Source',c.source])
    links.push(...c.sources??[])
    const star:Star={id:c.id,...(!c.rendering?{excerptKey:c.id}:{}),category:c.category,name:c.title.replace(/^\d+\s+/,''),layer,kind:c.group+' · '+c.category,
      body:[c.claim,c.context??'',c.citation].filter(Boolean),links,segments:[]}
    stars.set(c.id,star)
    c.passages.forEach(([label,url,ids])=>passage(star,label,url,ids))
    for(const ref of c.see){
      connect(c.id,ref,'Editorial link')
      if(!paths.get(ref)?.has(c.id))connect(ref,c.id,'Links here')
    }
  }
  for(const [row,parallel] of parallels.entries()){
    const [digest,n,label,ids,note,extra]=parallel
    const u=units.get(digest)
    if(!u||!archive){missing++;continue}
    const id='parallel/'+pin.accepted+'/'+row
    const by=u.voice?.author??archive.periods[u.period]!.name
    const star:Star={id,excerptKey:parallelKey(parallel),name:by+' · '+label+' · ¶'+n,kind:'Reviewed comparison · '+u.title,layer:'Living Catena',
      body:[note && 'Editorial note · '+note,u.voice?.status??'',...u.voice?.flags??[],u.credit].filter(Boolean),
      links:[['Open paragraph '+n,writingLink(u,n)]],segments:[]}
    stars.set(id,star)
    for(const [name,vs] of [[label,ids],...extra??[]] as [string,string[]][]){
      const hash=prefix+(vs.length===1?'v/'+vs[0]:'r/'+vs[0]+'/'+vs.at(-1))
      passage(star,name,hash,vs)
    }
  }
  function nearby(star:Star,includeShared=true){
    const out:Path[]=[]
    const seen=new Set([star.id])
    for(const [id,why] of paths.get(star.id)??[]){
      const target=stars.get(id)
      if(target){out.push({star:target,why});seen.add(id)}
    }
    if(!includeShared)return out
    const overlapping=new Map<string,Set<string>>()
    for(const v of star.segments)for(const id of verses.get(v)??[]){
      if(seen.has(id))continue
      if(!overlapping.has(id))overlapping.set(id,new Set())
      overlapping.get(id)!.add(v)
    }
    for(const [id,matches] of [...overlapping].sort((a,b)=>b[1].size-a[1].size)){
      out.push({star:stars.get(id)!,why:matches.size+' shared verse'+(matches.size===1?'':'s')})
    }
    return out
  }
  // One breadth-first traversal per origin. Ignore absent records and never infer
  // links from words, titles, or shared verse numbers in different editions.
  function routes(start:Star,includeShared=false){
    const queue=[start],parent=new Map<string,{from:string,edge:Path}>()
    for(const from of queue){
      for(const edge of nearby(from,includeShared)){
        const id=edge.star.id
        if(id===start.id||parent.has(id))continue
        parent.set(id,{from:from.id,edge})
        queue.push(edge.star)
      }
    }
    return (end:Star)=>{
      const route:Path[]=[]
      let id=end.id
      while(id!==start.id){
        const step=parent.get(id)
        if(!step)return []
        route.push(step.edge)
        id=step.from
      }
      return [{star:start,why:'Start'},...route.reverse()]
    }
  }
  return {stars,nearby,missing,routes}
}
