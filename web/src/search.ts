import PhraseWorker from './phrase.worker?worker&inline'
import { directory, type Scripture } from './scripture'
import { Reader, type Hit } from './reader'
import { reference } from './places'

let worker:Worker | undefined
function phrases(scripture:Scripture, edition:number,input:string,exact:boolean,signal:AbortSignal) {
  const listing=scripture.listings[edition]!
  const url=new URL(directory(listing)+'search.json',location.href).href
  return new Promise<[number,number,string][]>((resolve,reject)=>{
    signal.throwIfAborted()
    const job=worker??=new PhraseWorker()
    function stop() {
      job.terminate()
      worker=undefined
      reject(Error('Search interrupted'))
    }
    signal.addEventListener('abort',stop,{once:true})
    job.onerror=()=>{signal.removeEventListener('abort',stop);stop()}
    job.onmessage=({data})=>{
      signal.removeEventListener('abort',stop)
      job.onmessage=job.onerror=null
      if (data.failed) reject(Error('Search unavailable'))
      else resolve(data.hits)
    }
    job.postMessage({url,sha:listing.search,input,exact})
  })
}

// The caller owns one active search. Abort before starting a new request.
export async function search(scripture:Scripture,indices:number[],input:string,exact:boolean,signal:AbortSignal) {
  const hits:Hit[]=[], missing:string[]=[]
  const multi=indices.length>1
  const ready:Reader[]=[]
  if (!input.trim()) return {hits,missing,diagnostic:undefined}
  for (const edition of indices) {
    try {
      await scripture.index(edition,signal)
      ready.push(new Reader(scripture.editions,{edition,book:0,chapter:0,verse:null}))
    } catch {
      signal.throwIfAborted()
      missing.push(scripture.listings[edition]!.title)
    }
  }
  const addressed=ready.some(r=>r.addresses(input).length)
  if (!addressed) {
    for (const r of ready) {
      const diagnostic = r.addressDiagnostic(input)
      if (diagnostic) return {hits,missing,diagnostic:missing.length ? undefined : diagnostic}
    }
  }
  for (const r of ready) {
    signal.throwIfAborted()
    const edition=r.place.edition
    const prefix=multi?r.edition.title+' · ':''
    try {
      if (addressed) {
        const addresses=r.addresses(input)
        if (addresses.length<=4) await Promise.all(addresses.map(h=>scripture.read(h.place,signal)))
        hits.push(...r.addresses(input).map(h=>({...h,label:prefix+h.label})))
        continue
      }
      const chapters=r.edition.books.flatMap((b,book)=>b.chapters.map((_,chapter)=>({edition,book,chapter})))
      for (const [i,verse,excerpt] of await phrases(scripture,edition,input,exact,signal)) {
        const place={...chapters[i]!,verse}
        if (r.edition.books[place.book]!.chapters[place.chapter]!.verses[verse]!.kind!=='text') continue
        hits.push({place,label:prefix+reference(r.editions,place),excerpt})
      }
    } catch {
      signal.throwIfAborted()
      missing.push(r.edition.title)
    }
  }
  return {hits,missing,diagnostic:undefined}
}
