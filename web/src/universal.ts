import {excerpt,showExcerpt,parallelKey} from './excerpts'
import {Reader} from './reader'
import type {Scripture} from './scripture'
import {nameQuery} from './saints'
import {inPeriod,titleRank,type Plan} from './query-plan'
import {localSource,removeIndex,storeRequest} from './device-index'
import TextWorker from './patristic.worker?worker&inline'
import {paragraphMatch,type TextJob,type TextResult,type PassageHit} from './patristic-query'
import {tag,action,external} from './guide'
import {discoveryQuery,group,fold} from './discover'
import {writingLink} from './journeys'
import {hasIndex,readings} from './concordance'
import {released} from './early'
import type {Archive,Unit} from './history'
import history from './history-pin.json'
import book from './incarnation.json'
import pin from './semantic-pin.json'
import './universal.css'

type Directory=(signal:AbortSignal)=>Promise<Archive>
const label=(a:Archive,u:Unit)=>[u.voice?.author??a.periods[u.period]!.name,u.title].join(' · ')
const partial=(a:Archive)=>a.voicesMissing || (released()&&!a.units.some(u=>u.anf))
export const catenaAvailable=()=>hasIndex() && !!document.getElementById('semantic-links')
  && !(pin.withdrawn as string[]).includes(pin.accepted)

function within(a:Archive,u:Unit,plan:Plan){
  const period=a.periods[u.period]!
  const [name,...series]=period.name.split(' · ')
  const writer=u.voice?.author??(u.anf?(/^(Account about|Indirect witnesses)/.test(u.credit)?'':u.credit.split(' · ')[0]!):name!)
  const work=u.voice?u.title:[...series,u.title].join(' ')
  return fold(writer).includes(fold(nameQuery(plan.author))) && fold(work).includes(fold(plan.work)) && inPeriod(plan,period.dates)
}

function source(a:Archive,u:Unit,n:number){
  const item=tag('article')
  item.append(external(label(a,u)+' · ¶'+n,writingLink(u,n)))
  for(const d of a.periods[u.period]!.dates)
    item.append(tag('small','Catalogue range · '+(d.approx?'c. ':'')+d.start+'–'+d.end+' · '+d.credit))
  if(u.anf)item.append(tag('small',u.credit))
  if(u.voice)item.append(tag('small',[u.voice.status,...u.voice.flags].join(' · ')))
  if(u.conflict)item.append(tag('small','Opening verse withheld · '+u.conflict))
  return item
}

export async function catenaSearch(parent:HTMLElement,plan:Plan,directory:Directory,signal:AbortSignal,only:boolean,scripture:Scripture){
  const text=plan.text
  if(!catenaAvailable())return
  const host=tag('div')
  host.className='discovery'
  host.setAttribute('aria-live','off')
  parent.append(host)
  const summary=tag('div')
  summary.role='status'
  host.append(summary)
  if(only)summary.textContent='Checking the Catena…'
  try{
    // Overlap alone would accept impossible intervals such as Isaiah 6:1–999.
    // Validate against the edition that actually supplies the Catena identifiers.
    const ranges=[...plan.groups.flat(),...plan.excluded].filter(v=>/\d+:\d+[-–]\d+/.test(v))
    if(ranges.length){
      const edition=scripture.listings.findIndex(e=>e.source.id===pin.edition && e.source.snapshot===pin.snapshot)
      if(edition<0)throw Error('Catena edition unavailable')
      await scripture.index(edition,signal)
      if(signal.aborted)return
      const reader=new Reader(scripture.editions,{edition,book:0,chapter:0,verse:null})
      for(const range of ranges){
        const diagnostic=reader.addressDiagnostic(range)
        if(diagnostic){
          if(only||plan.advanced)summary.textContent='Living Catena · '+diagnostic
          return
        }
      }
    }
    const [a,links]=await Promise.all([directory(signal),readings()])
    if(signal.aborted)return
    summary.replaceChildren()
    const units=new Map(a.units.map(u=>[u.digest,u]))
    const addressKey=(s:string)=>fold(s).replaceAll('–','-').replace(/\s+/g,' ')
    const match=discoveryQuery(text)
    const terms=fold(text).split(/\s+/)
    const found=links.flatMap(row=>{
      const [digest,n,name,ids,note,other=[]]=row
      const key=parallelKey(row)
      const u=units.get(digest)
      if(!u||!within(a,u,plan))return []
      const spans:[string,string[]][]=[[name,ids],...other]
      const fields=[label(a,u),note,excerpt(key)?.text??'']
      const labels=spans.map(x=>x[0])
      const words=fold([...fields,...labels].join(' '))
      const direct=match(fields,labels)
      if(plan.advanced){
        const test=(v:string)=>{
          if(/\d+:\d+/.test(v))return discoveryQuery(v)([],labels)
          const find=paragraphMatch(fold(v))
          return !!find&&[...fields,...labels].some(value=>find(fold(value)))
        }
        if(!plan.groups.some(g=>g.every(test)) || plan.excluded.some(test))return []
      }else if(!direct && (text.includes(':')||terms.length<2||!terms.every(t=>words.includes(t))))return []
      const rank=labels.some(l=>addressKey(l)===addressKey(text))?200:direct&&text.includes(':')?150:
        Math.max(titleRank(text,fields[0]!),titleRank(text,note))+(direct?30:0)
      return [{u,n,note,spans,rank,key}]
    }).sort((x,y)=>y.rank-x.rank)
    if(partial(a))host.append(tag('p','Some writings are unavailable. Search again after reconnecting.'))
    if(!found.length){
      if(only)summary.append(tag('p','No reviewed reading matches this query. Try a writer, a theme or a full verse address.'))
      return
    }
    const cards=group(host,'Living Catena')
    cards.add(tag('small','WEB British · Closer matches appear first. The order says nothing about a writer’s authority. Links open in new tabs.'))
    cards.page(found,({u,n,note,spans,key})=>{
      const item=source(a,u,n)
      showExcerpt(item,key)
      item.append(tag('p',note))
      for(const [title,ids] of spans){
        const route=ids.length===1?['v',ids[0]]:['r',ids[0],ids.at(-1)]
        item.append(external(title,['#v1',pin.edition,pin.snapshot,...route].join('/')))
      }
      return item
    })
    summary.className='searchAnnouncement'
    summary.textContent=found.length+' Catena results'
  }catch{if(!signal.aborted)summary.textContent='Catena unavailable. Check the connection and try again.'}
}

function scan(job:TextJob,signal:AbortSignal){
  return new Promise<TextResult>((resolve,reject)=>{
    signal.throwIfAborted()
    const worker=new TextWorker()
    function finish(){
      signal.removeEventListener('abort',stop)
      worker.terminate()
    }
    function stop(){finish();reject(Error('Interrupted'))}
    signal.addEventListener('abort',stop,{once:true})
    worker.onerror=worker.onmessageerror=stop
    worker.onmessage=({data}:MessageEvent<TextResult>)=>{
      finish()
      if(data.failed)reject(Error('Unverified text'))
      else resolve(data)
    }
    worker.postMessage(job,job.bytes?[job.bytes]:[])
  })
}

export function offerFullText(parent:HTMLElement,plan:Plan,directory:Directory,signal:AbortSignal){
  const host=tag('div')
  host.className='discovery fullSearch'
  host.setAttribute('aria-live','off')
  parent.append(host)
  const form=tag('form'),author=tag('input')
  author.type='search'
  author.placeholder='Writer or work (optional)'
  author.setAttribute('aria-label',author.placeholder)
  author.maxLength=100
  const submit=tag('button','Search paragraphs')
  const state=tag('p'),rows=tag('div')
  state.role='status'
  const phrase=plan.text
  const storage=tag('details')
  const keep=tag('input')
  keep.type='checkbox'
  const check=tag('label')
  check.append(keep,' Index the collections searched on this device')
  const notice=tag('p')
  notice.role='status'
  const clear=action('Delete local index',async()=>{
    cancel()
    try{await removeIndex();keep.checked=false;notice.textContent='Local search index deleted.'}
    catch{notice.textContent='Storage unavailable. Check this browser’s site settings.'}
  })
  storage.append(tag('summary','On-device index'),check,tag('small','Optional. Allow about 55 MB plus browser overhead for all three archives. Stopping a search keeps completed archives. Saves verified archive files and a word index in this browser, including other works in the same archives. No queries are saved. Later searches use saved archives automatically. This does not install the whole site offline.'),clear,notice)
  const hint=tag('small','A phrase matches consecutive words. AND, OR and exclusions apply within one paragraph. Case and punctuation are ignored. Up to 49 MB before caching. Headings and editorial text can match. Links open in a new tab.')
  const stop=action('Stop',()=>{cancel();state.textContent='Paragraph search stopped.'})
  stop.hidden=true
  form.append(author,submit)
  host.append(tag('h3','Full text of writings'),hint,storage,form,stop,state,rows)
  let current:AbortController|undefined
  function restoreControls(){
    submit.disabled=false
    if(document.activeElement===stop)submit.focus()
    stop.hidden=true
  }
  function cancel(){
    current?.abort()
    restoreControls()
    state.textContent=''
    rows.replaceChildren()
  }
  signal.addEventListener('abort',cancel,{once:true})
  author.oninput=keep.onchange=cancel
  form.onsubmit=async e=>{
    e.preventDefault()
    cancel()
    if(signal.aborted)return
    if(![...plan.groups.flat(),...plan.excluded].every(paragraphMatch)){state.textContent='Enter words to search for.';return}
    current=new AbortController()
    const task=current.signal
    stop.hidden=false
    if(document.activeElement===submit)stop.focus()
    submit.disabled=true
    state.textContent='Opening the directory…'
    try{
      const a=await directory(task)
      task.throwIfAborted()
      const filter=fold(author.value)
      const subset=a.units.filter(u=>within(a,u,plan)&&fold(label(a,u)).includes(filter))
      const units=new Map(subset.map(u=>[u.digest,u]))
      const hits:PassageHit[]=[]
      let total=0,works=0,checked=0,failed=0,saved=0,reused=0,storageError=false
      const save=keep.checked
      notice.textContent=''
      async function batch(kind:TextJob['kind'],members:Unit[],sha='',url=''){
        if(!members.length)return
        state.textContent='Searching “'+phrase+'” · '+checked+' of '+subset.length+' writings checked…'
        try{
          const job:TextJob={kind,sha,plan,save,bodies:members.map(u=>({
            digest:u.digest,...(u.body?{body:u.body}:{}),...(kind==='inline'?{paragraphs:u.paragraphs}:{})
          }))}
          if(url){
            const stored=await localSource(sha,task).catch(()=>undefined)
            if(stored){
              job.bytes=stored.bytes
              job.cached={postings:stored.postings,checksum:stored.checksum}
            }
          }
          if(url&&!job.bytes){
            const response=await fetch(url,{signal:task,referrerPolicy:'no-referrer',redirect:'error'})
            if(!response.ok)throw Error()
            job.bytes=await response.arrayBuffer()
          }
          const result=await scan(job,task).catch(async error=>{
            task.throwIfAborted()
            if(!job.cached)throw error
            await storeRequest(s=>s.delete(sha),true,task).catch(()=>{})
            delete job.cached
            const response=await fetch(url,{signal:task,referrerPolicy:'no-referrer',redirect:'error'})
            if(!response.ok)throw Error()
            job.bytes=await response.arrayBuffer()
            return scan(job,task)
          })
          task.throwIfAborted()
          if(result.reused)reused++
          if(result.saved)saved++
          if(result.storageError)storageError=true
          hits.push(...result.hits)
          total+=result.total
          works+=result.works
          checked+=members.length
        }catch{task.throwIfAborted();failed+=members.length}
      }
      await batch('history',subset.filter(u=>!u.voice&&!u.anf&&u.digest!==book.sha256),history.sha256,'./history/collection-'+history.sha256+'.json')
      if(a.voiceBulk)await batch('voices',subset.filter(u=>u.voice),a.voiceBulk,'./voices/'+a.voiceBulk+'.json')
      await batch('single',subset.filter(u=>u.digest===book.sha256),book.sha256,'./incarnation-'+book.sha256+'.json')
      await batch('inline',subset.filter(u=>u.anf))
      task.throwIfAborted()
      hits.sort((a,b)=>b.rank-a.rank)
      hits.splice(500)
      if(saved||reused||storageError){
        notice.textContent='Archives indexed · '+saved+' · reused · '+reused+(storageError?' · Some archives could not be saved. Storage may be full or unavailable. Search continued without saving them.':'')
        storage.open=true
      }
      state.textContent=checked?total.toLocaleString('en-GB')+' matching paragraphs in '+works+' of '+checked+' writings checked.':'No writings checked.'
      if(failed||partial(a))state.append(' Incomplete results. Some sources could not be verified. Reconnect and try again.')
      else if(!subset.length)state.append(' Try another writer or work.')
      if(total>hits.length)state.append(' Showing the first '+hits.length+' by relevance. Narrow the phrase or writer for more specific results.')
      if(hits.length)rows.append(tag('small','Ranked by term proximity, match position and paragraph length. Excerpts highlight the first required term.'))
      group(rows,'Paragraphs').page(hits,h=>{
        const item=source(a,units.get(h.digest)!,h.line),p=tag('p')
        p.append(h.snippet[0],tag('mark',h.snippet[1]),h.snippet[2])
        item.append(p)
        return item
      })
    }catch{if(!task.aborted)state.textContent='Writings unavailable. Try again.'}
    finally{if(!task.aborted)restoreControls()}
  }
}
