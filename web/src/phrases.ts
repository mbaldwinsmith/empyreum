import MiniSearch from 'minisearch'

export const tokens=(s:string)=>s.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu)??[]
const word=/[\p{L}\p{N}\p{M}]/u
function literalMatch(text:string, phrase:string) {
  for (let i=text.indexOf(phrase);i>=0;i=text.indexOf(phrase,i+1)) {
    if (i && word.test(phrase[0]!) && word.test(text[i-1]!)) continue
    const end=i+phrase.length
    if (end<text.length && word.test(phrase.at(-1)!) && word.test(text[end]!)) continue
    return true
  }
  return false
}
const literal=(s:string)=>s.trim().normalize('NFC').toLowerCase().replace(/\s+/g,' ')

// One verified edition per worker. Candidate retrieval is deliberately broader
// than phrase matching. Only consecutive tokens in a single reading qualify.
export function partition(rows:string[][]) {
  const index=new MiniSearch({fields:['text'],tokenize:tokens,autoVacuum:false})
  const locations:[number,number][]=[]
  rows.forEach((chapter,c)=>chapter.forEach((text,v)=>{
    const id=locations.push([c,v])-1
    index.add({id,text})
  }))
  return (input:string,exact:boolean)=>{
    const query=tokens(input)
    if (!query.length) return []
    const phrase=literal(input)
    const matches:[number,number,string][]=[]
    for (const hit of index.search(input,{combineWith:'AND'})) {
      const [c,v]=locations[hit.id]!
      const text=rows[c]![v]!
      const words=tokens(text)
      if (words.some((word,i)=>word===query[0] && query.every((w,j)=>words[i+j]===w))
        && (!exact || literalMatch(literal(text),phrase))) matches.push([c,v,text])
    }
    return matches.sort((a,b)=>a[0]-b[0] || a[1]-b[1])
  }
}
