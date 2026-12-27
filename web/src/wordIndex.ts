export type Token = [id:string, raw:string, form:string, source:string, analyses:[string,string,string][], variant:string]
export type TextBook = (Token|string)[][]
export type Source = { id:string, language:string, direction:string, edition:string, credit:string, terms:string[], text:string, annotations:string, indexes:string }
export type Pack = { source:Source, title:string, stamp:string, example:string, modes:string[], shards:string[],
  books:{ name:string, labels:string[], sha:string }[] }
export type End = { id:string, where:[string,string,string,number] }
export type Link = { revision:string, verb:string, basis:string, ends:End[][] }
export type Manifest = { version:number, editions:Pack[], links:Link[] }

export function term(mode:string, input:string) {
  let value = input.trim().normalize('NFC')
  if (mode === 'relaxed' || mode === 'classical') {
    value = value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
      .replaceAll('ς','σ').replaceAll('æ','ae').replaceAll('œ','oe').replaceAll('ʼ','’')
    if (mode === 'classical') value = value.replaceAll('j','i').replaceAll('v','u')
  }
  const lookup = mode + ':' + value
  let bucket = 0
  for (const c of lookup) bucket = (bucket * 31 + c.codePointAt(0)!) % 64
  return { lookup, bucket }
}

export function distribution(hits:number[]) {
  const counts=new Map<number,number>()
  for (const hit of hits) {
    const [book]=unpack(hit)
    counts.set(book,(counts.get(book)??0)+1)
  }
  return counts
}

export function unpack(location:number) {
  return [Math.floor(location / 10000000), Math.floor(location / 1000) % 10000, location % 1000] as const
}

export async function load<T>(url:string, sha:string):Promise<T> {
  const response = await fetch(url, { redirect:'error', referrerPolicy:'no-referrer' })
  if (!response.ok) throw Error('Missing data')
  const raw = await response.arrayBuffer()
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',raw))
  if (Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('') !== sha) throw Error('Stale data')
  return JSON.parse(new TextDecoder().decode(raw))
}
