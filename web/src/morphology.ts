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

// Open Scriptures, Hebrew Morphology Codes. The language applies to all parts.
// https://hb.openscriptures.org/parsing/HebrewMorphologyCodes.html
type Codes=Record<string,string>
const stems:Record<string,Codes>={
  H:{q:'qal',N:'niphal',p:'piel',P:'pual',h:'hiphil',H:'hophal',t:'hithpael',o:'polel',O:'polal',r:'hithpolel',m:'poel',M:'poal',k:'palel',K:'pulal',Q:'qal passive',l:'pilpel',L:'polpal',f:'hithpalpel',D:'nithpael',j:'pealal',i:'pilel',u:'hothpaal',c:'tiphil',v:'hishtaphel',w:'nithpalel',y:'nithpoel',z:'hithpoel'},
  A:{q:'peal',Q:'peil',u:'hithpeel',p:'pael',P:'ithpaal',M:'hithpaal',a:'aphel',h:'haphel',s:'saphel',e:'shaphel',H:'hophal',i:'ithpeel',t:'hishtaphel',v:'ishtaphel',w:'hithaphel',o:'polel',z:'ithpoel',r:'hithpolel',f:'hithpalpel',b:'hephal',c:'tiphel',m:'poel',l:'palpel',L:'ithpalpel',O:'ithpolel',G:'ittaphal'}
}
const conjugation:Codes={p:'perfect',q:'sequential perfect',i:'imperfect',w:'sequential imperfect',h:'cohortative',j:'jussive',v:'imperative',r:'active participle',s:'passive participle',a:'infinitive absolute',c:'infinitive construct'}
const parts:Codes={
  T:'particle',Nx:'noun',Aa:'adjective',Ac:'cardinal',Ag:'gentilic adjective',Ao:'ordinal',C:'conjunction',D:'adverb',
  Nc:'common noun',Ng:'gentilic noun',Np:'proper name',Pd:'demonstrative pronoun',Pf:'indefinite pronoun',
  Pi:'interrogative pronoun',Pp:'personal pronoun',Pr:'relative pronoun',R:'preposition',Rd:'preposition with article',
  Sd:'directional he',Sh:'paragogic he',Sn:'paragogic nun',Sp:'pronominal suffix',
  Ta:'affirmation',Td:'definite article',Te:'exhortation',Ti:'question particle',Tj:'interjection',
  Tm:'demonstrative particle',Tn:'negation',To:'direct object marker',Tr:'relative particle'
}
const nominal:Codes[]=[{b:'both genders',c:'common gender',f:'feminine',m:'masculine'},{d:'dual',p:'plural',s:'singular'},{a:'absolute',c:'construct',d:'determined'}]
const personal=[fields[0]!,...nominal.slice(0,2)]
export function parseHebrew(code:string){
  const language=code.charAt(0)
  const table=stems[language]
  if(!table)return ''
  const labels:string[]=[]
  for(const part of code.slice(1).split('/')){
    let data:Codes[]=[], name:string|undefined, rest=''
    if(part.startsWith('V')){
      const stem=table[part.charAt(1)], kind=part.charAt(2)
      if(!stem||!conjugation[kind])return ''
      name=stem+' '+conjugation[kind]
      data='rs'.includes(kind)?nominal:'ac'.includes(kind)?[]:personal
      rest=part.slice(3)
    }else{
      name=parts[part.slice(0,2)]
      rest=part.slice(2)
      if(/^[AN]/.test(part))data=nominal
      if(/^(P|Sp)/.test(part))data=personal
    }
    if(!name || (rest.length!==data.length && !/^(Np|Pf|Pi)$/.test(part)))return ''
    for(const [i,c] of [...rest].entries()){
      if(c==='x')continue
      const label=data[i]![c]
      if(!label)return ''
      name+=' · '+label
    }
    labels.push(name)
  }
  return (language==='H'?'Hebrew':'Aramaic')+' · '+labels.join(' + ')
}
