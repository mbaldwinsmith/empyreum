import {checked} from './scripture'
import {term,unpack,type Manifest,type TextBook,type Token} from './wordIndex'
import {tag,external,action} from './guide'
import type {Plan} from './query-plan'

export async function nativeResults(parent:HTMLElement,plan:Plan,signal:AbortSignal){
  const pin=document.querySelector<HTMLMetaElement>('meta[name="word-release"]')?.content
  if(!pin)return
  const host=tag('div')
  host.className='discovery languages'
  host.setAttribute('aria-live','off')
  parent.prepend(host)
  const summary=tag('div')
  summary.role='status'
  summary.className='searchAnnouncement'
  host.before(summary)
  host.textContent='Checking language indexes…'
  try{
    const m=await checked<Manifest>('./words/index.json',pin,signal)
    if(m.version!==1)throw Error()
    const language=plan.language||(/\p{Script=Greek}/u.test(plan.text)?'grc':/\p{Script=Hebrew}/u.test(plan.text)?'he':
      plan.mode==='lemma'?'':'la')
    const packs=m.editions.filter(p=>!language||p.source.language===language)
    signal.throwIfAborted()
    host.replaceChildren(tag('h3','Original languages'),tag('small','Short token windows omit punctuation and morpheme separators. Open a word to check the edition.'))

    await Promise.all(packs.map(async pack=>{
      const box=tag('article')
      host.append(box)
      box.append(tag('strong',pack.title))
      if(!pack.modes.includes(plan.mode)){
        box.append(tag('p','This edition does not supply '+plan.mode+' lookup.'))
        return
      }
      const base='./words/'+pack.source.id+'/'
      const {lookup,bucket}=term(plan.mode,plan.text)
      try{
        const map=await checked<Record<string,number[]>>(base+'s'+bucket+'.json',pack.shards[bucket]!,signal)
        const hits=map[lookup]??[]
        const mode=plan.mode==='lemma'?'lemma':plan.mode+' spelling'
        box.append(tag('p',hits.length.toLocaleString('en-GB')+(hits.length===1?' occurrence · ':' occurrences · ')+mode),
          tag('small',pack.source.credit))
        const s=pack.source
        const credits=tag('details')
        credits.append(tag('summary','Edition, credits and licences'),tag('p',s.edition),tag('p',[s.text,s.annotations,s.indexes].join(' ')),
          tag('p','Empyreum separated word forms, labelled variants, normalised search keys and added local indexes. Layout and spacing adapted.'))
        s.terms.forEach((url,i)=>credits.append(external((url.includes('creativecommons.org')?'Licence':'Source')+' '+(i+1),url)))
        box.append(credits)
        if(!hits.length)return
        const body=tag('div')
        box.append(body)
        const books=new Map<number,Promise<TextBook>>()
        let offset=0
        async function next(){
          const batch=hits.slice(offset,offset+5)
          offset+=batch.length
          const status=tag('p','Checking occurrences…')
          body.append(status)
          for(const pos of batch){
            const [b,v,n]=unpack(pos)
            const book=pack.books[b]!,ref=book.labels[v]!
            try{
              if(!books.has(b))books.set(b,checked<TextBook>(base+'b'+b+'.json',book.sha,signal))
              const lines=await books.get(b)!
              const words=lines[v]!.filter((w):w is Token=>typeof w!=='string')
              const token=words[n]!
              const route=['?words#w1',pack.stamp,encodeURIComponent(book.name),encodeURIComponent(ref.split(':')[0]!),token[0]].join('/')
              const item=tag('div'),line=tag('p')
              line.lang=pack.source.language
              line.dir=pack.source.direction
              for(let j=Math.max(n-3,0);j<Math.min(n+4,words.length);j++){
                const raw=words[j]![1].replaceAll('/','')
                line.append(j===n?tag('mark',raw):raw,' ')
              }
              item.append(external(book.name+' '+ref+' · word '+(n+1),route),line)
              if(token[5])item.append(tag('small',token[5]))
              body.append(item)
            }catch{
              if(signal.aborted)return
              books.delete(b)
              body.append(tag('p',book.name+' '+ref+' · text unavailable.'))
            }
          }
          books.clear()
          status.remove()
          if(offset<hits.length){
            const more=action('More · '+pack.title,async()=>{
              more.remove()
              const index=body.childElementCount
              await next()
              body.children[index]?.querySelector('a')?.focus()
            })
            body.append(more)
          }
        }
        await next()
      }catch{if(!signal.aborted)box.append(tag('p','Index unavailable. Reconnect and try again.'))}
    }))
    if(!signal.aborted)summary.textContent=Array.from(host.querySelectorAll('article'),box=>
      box.querySelector('strong')!.textContent+' · '+box.querySelector('p')?.textContent).join('. ')||'No language editions available.'
  }catch{if(!signal.aborted)summary.textContent=host.textContent='The language catalogue could not be verified.'}
}
