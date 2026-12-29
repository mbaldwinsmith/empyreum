import type {Pack,Token} from './wordIndex'

type Note={
  stamp:string,edition:string,book:string,verse:string,word:number,id:string,raw:string,
  title:string,note:string,group:string,alternative?:string,ref:string[]
}
type Packet={notes:Note[],references:Record<string,string>}

export function citation(label:string,url:string){
  const a=document.createElement('a')
  a.textContent=label+' ↗'
  a.href=url
  a.target='_blank'
  a.rel='noopener noreferrer'
  return a
}

function jump(n:Note,language:string,restore:()=>void){
  const a=document.createElement('a')
  a.href='#w1/'+n.stamp+'/'+encodeURIComponent(n.book)+'/'+encodeURIComponent(n.verse.split(':')[0]!)+'/'+n.id
  const term=document.createElement('bdi')
  term.textContent=n.raw.replaceAll('/','')
  term.lang=language
  a.onclick=e=>{
    if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&a.hash===location.hash){
      e.preventDefault()
      restore()
    }
  }
  a.append(term,' · '+n.book+' '+n.verse+' · '+n.title)
  return a
}

// A preview script can supply the proposed readings in an isolated local copy.
// No proposals are imported into Vite or included in the public release.
export function wordNotes(restore:()=>void){
  const json=document.getElementById('wordNotes')?.textContent
  const packet:Packet=json?JSON.parse(json):{notes:[],references:{}}
  const examples=document.createElement('details')
  examples.className='senseExamples'
  document.getElementById('wordControls')!.after(examples)
  let language=''
  let notes:Note[]=[]
  function setup(p:Pack){
    language=p.source.language
    notes=packet.notes.filter(n=>n.edition===p.source.id&&n.stamp===p.stamp)
    examples.hidden=!notes.length
    const summary=document.createElement('summary')
    summary.textContent='Explore meanings · review examples'
    examples.replaceChildren(summary)
    const seen=new Set<string>()
    for(const n of notes){
      if(seen.has(n.group+n.title))continue
      seen.add(n.group+n.title)
      examples.append(jump(n,language,restore))
    }
  }
  function show(parent:HTMLElement,t:Token,book:string,verse:string,pos:number){
    const n=notes.find(v=>v.id===t[0]&&v.raw===t[1]&&v.book===book&&v.verse===verse&&v.word===pos+1)
    if(!n)return
    const panel=document.createElement('section')
    panel.className='senseNote'
    const title=document.createElement('strong')
    title.textContent=n.title+' · editorial preview'
    const para=document.createElement('p')
    para.textContent=n.note
    panel.append(title,para)
    if(n.alternative){
      const alt=document.createElement('p')
      alt.textContent='Alternative · '+n.alternative
      panel.append(alt)
    }
    const other=notes.find(o=>o.group===n.group&&o.title!==n.title)
    if(other)panel.append('Compare ',jump(other,language,restore))
    const refs=document.createElement('div')
    for(const key of n.ref)refs.append(citation(key,packet.references[key]!))
    panel.append(refs)
    parent.append(panel)
  }
  return {setup,show,entries:()=>notes}
}

export function dictionary(parent:HTMLElement,edition:string,lemma:string){
  if(edition==='morphgnt-sblgnt'){
    parent.append(citation('Look up '+lemma+' · Logeion','https://logeion.uchicago.edu/'+encodeURIComponent(lemma)))
  }else if(edition==='oshb'){
    const id=lemma.split('/').find(s=>/^\d{1,4}( [a-z])?$/.test(s))?.split(' ')[0]
    if(id)parent.append(citation('BDB entry group · '+id,'https://biblehub.com/bdb/'+id+'.htm'))
  }
}
