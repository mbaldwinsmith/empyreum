// Decode only complete eight-position MorphGNT parses. Retain the original alongside.
const fields:Record<string,string>[]=[
  {'1':'first person','2':'second person','3':'third person'},
  {P:'present',I:'imperfect',F:'future',A:'aorist',X:'perfect',Y:'pluperfect'},
  {A:'active',M:'middle',P:'passive'},
  {I:'indicative',D:'imperative',S:'subjunctive',O:'optative',N:'infinitive',P:'participle'},
  {N:'nominative',G:'genitive',D:'dative',A:'accusative',V:'vocative'},
  {S:'singular',P:'plural'},{M:'masculine',F:'feminine',N:'neuter'},{C:'comparative',S:'superlative'}
]
export function parseGreek(code:string){
  const parts=code.trim().split(/\s+/).at(-1)!
  if(parts.length!==8)return ''
  const labels:string[]=[]
  for(const [i,key] of [...parts].entries()){
    if(key==='-')continue
    const label=fields[i]![key]
    if(!label)return ''
    labels.push(label)
  }
  return labels.join(' · ')
}
