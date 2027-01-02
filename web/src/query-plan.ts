export type Plan={
  scope:number, text:string, groups:string[][], excluded:string[], author:string, work:string,
  before:number, after:number, language:string, mode:string, advanced:boolean
}
const scopes:Record<string,number>={scripture:1,cosmos:2,calendar:3,writings:4,documents:5,words:6,catena:7,text:8,printed:9}
const syntax=()=>Error('Use words or quoted phrases joined with AND or OR. Use a minus sign before exclusions.')
export function parseQuery(input:string,scope:number):Plan{
  const plan:Plan={scope,text:'',groups:[[]],excluded:[],author:'',work:'',before:0,after:0,language:'',mode:'relaxed',advanced:false}
  const plain:string[]=[]
  const seen=new Set<string>()
  // Resolve copied verse ranges before the minus sign is parsed as exclusion.
  let rest=input.trim().replace(/[“”]/g,'"')
    .replace(/(\d+:\d+)\s*[-‐‑‒–—−]\s*(?=\d)/g,'$1–')
  let need=false,filtered=false
  while(rest){
    const token=/^(-?)(?:([a-zA-Z]+):)?(?:"([^"]+)"|([^"\s]+))(?=\s|$)/u.exec(rest)
    if(!token)throw syntax()
    rest=rest.slice(token[0].length).trim()
    const key=token[2]?.toLowerCase(),v=(token[3]??token[4]!).trim()
    if(!v||v==='-'||(!key&&!token[3]&&/^[a-zA-Z]+:$/.test(v)))throw syntax()
    if(key){
      if(seen.has(key)||token[1])throw Error('Use '+key+': once without a minus sign.')
      seen.add(key)
      if(key==='in'){
        if(!Object.hasOwn(scopes,v))throw Error('Unknown collection. Try in:catena, in:text or in:words.')
        plan.scope=scopes[v]!
      }else if(key==='author'||key==='work'){plan[key]=v;filtered=true}
      else if(key==='before'||key==='after'){
        if(!/^[1-9]\d{0,3}$/.test(v))throw Error('Use a positive year, for example before:400.')
        plan[key]=Number(v);filtered=true
      }else if(key==='lang'){
        if(!['he','grc','la'].includes(v))throw Error('Choose lang:he, lang:grc or lang:la.')
        plan.language=v
      }else if(key==='lemma'||key==='exact'||key==='relaxed'||key==='classical'){
        if([...seen].filter(k=>['lemma','exact','relaxed','classical'].includes(k)).length>1)throw syntax()
        plan.mode=key;plain.push(v);plan.groups.at(-1)!.push(v)
      }else throw Error('Unknown operator '+key+':. See Search help.')
    }else if(token[1]){
      plan.excluded.push(v);plan.advanced=true
    }else if(token[4]==='AND'||token[4]==='OR'){
      if(need||!plan.groups.at(-1)!.length)throw syntax()
      if(v==='OR')plan.groups.push([])
      need=true;plan.advanced=true
    }else{
      if(token[3]!==undefined)plan.advanced=true
      plain.push(v);plan.groups.at(-1)!.push(v);need=false
    }
  }
  if(need||!plain.length)throw syntax()
  plan.text=plain.join(' ')
  if(plan.after && plan.before && plan.after>=plan.before)throw Error('The after year must be earlier than the before year.')
  if(plan.language||['lemma','exact','relaxed','classical'].some(k=>seen.has(k))){
    if(plan.scope && plan.scope!==6)throw Error('Choose Original languages or All collections.')
    plan.scope=6
  }
  const logic=plan.excluded.length||plan.groups.length>1||plan.advanced&&plain.length>1
  if(filtered||logic){
    if(![0,7,8].includes(plan.scope))throw Error('Combine filters and Boolean terms in Living Catena or Full text of writings.')
    if(!plan.scope)plan.scope=-1
  }
  if(plan.scope===6 && (plain.length!==1 || (plan.mode!=='lemma'&&/\s/.test(plan.text))))throw Error('Enter a single spelling or lemma identifier.')
  if(!plan.advanced)plan.groups=[[plan.text]]
  else plan.groups=plan.groups.map(group=>{
    const parts:string[]=[]
    for(const part of group){
      if(/^\d+:\d+(?:[-–]\d+)?$/.test(part)&&parts.length){
        const name=parts.pop()!
        const prefix=/^[123]$/.test(parts.at(-1)??'')?parts.pop()+' ':''
        parts.push(prefix+name+' '+part)
      }else parts.push(part)
    }
    return parts
  })
  return plan
}

type DateRange={start:number,end:number}
export function inPeriod(p:Plan,dates:DateRange[]){
  if(!p.before&&!p.after)return true
  return dates.length>0 && dates.every(d=>(!p.before||d.end<p.before)&&(!p.after||d.start>p.after))
}
export const normal=(s:string)=>s.normalize('NFC').toLowerCase().replaceAll('ς','σ').replaceAll('ſ','s').match(/[\p{L}\p{N}\p{M}]+/gu)??[]
export function titleRank(query:string,title:string){
  const q=normal(query).join(' '),t=normal(title).join(' ')
  if(!q)return 0
  return t===q?100:t.startsWith(q+' ')?80:(' '+t+' ').includes(' '+q+' ')?60:t.includes(q)?20:0
}
