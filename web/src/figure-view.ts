import {readings} from './concordance'
import {writingLink} from './journeys'
import {action,tag,external} from './guide'
import {connectionDetail,catalogue,type Connection} from './connections'
import {findPeople,literal,available,branches,traceName,pathHash,canTrace,type Person} from './figures'
import {resolve} from './places'
import type {Scripture} from './scripture'
import type {WritingAccess} from './writing-sky'
import './figure.css'

export type FigureAccess={
  map:()=>void,scripture:Scripture,selected:()=>Person|undefined,select:(p:Person)=>void,
  read:(hash:string,p:Person,back:()=>void)=>void,writings:WritingAccess|undefined
}
export function pins(host:HTMLElement,text:string,open:(p:Person)=>void,more:(q:string)=>void){
  host.replaceChildren()
  if(text.trim().length<2)return
  const found=findPeople(text)
  for(const p of found.slice(0,3)){
    const b=action('',()=>open(p))
    b.className='figurePin'
    b.append(tag('strong',p.name),tag('span',literal(p)?'Name matches →':'Open figure map →'))
    host.append(b)
  }
  if(found.length>3)host.append(action('All '+found.length+' figures',()=>more(text)))
  else if(!found.length&&canTrace(text))host.append(action('Find “'+text+'” as a biblical name',()=>more(text)))
}

export function figureView(dialog:HTMLDialogElement,access:FigureAccess,all:()=>void,toMap:()=>void){
  const {scripture:s}=access
  const saved=new Map<string,[number,number]>()
  let ticket=0
  let request:AbortController|undefined
  let lastQuery=''
  const stop=()=>{ticket++;request?.abort()}
  dialog.addEventListener('close',()=>{if(!dialog.open)stop()})
  function header(){
    stop()
    dialog.classList.remove('overview')
    const head=tag('div')
    head.className='lcTop figureTop'
    head.append(action('All stars',all),action('Figures',()=>directory(lastQuery)),action('Close',()=>dialog.close()))
    dialog.replaceChildren(head)
    dialog.scrollTop=0
    return head
  }
  function directory(initial=''){
    header()
    const area=tag('section'),input=tag('input'),rows=tag('div'),status=tag('p')
    area.className='personDirectory'
    rows.className='personRows'
    input.type='search';input.placeholder='Our Lady, St Peter, St Moses…';input.value=lastQuery=initial
    input.setAttribute('aria-label','Find a biblical figure')
    status.role='status'
    area.append(tag('h2','Biblical figures'),input,status,rows)
    dialog.append(area)
    const render=()=>{
      stop()
      const q=lastQuery=input.value.trim()
      const matches=findPeople(q)
      status.textContent=matches.length?'Choose a figure to explore Scripture and Tradition.':'No listed figure. Try a different spelling or look for the name in Scripture.'
      rows.replaceChildren()
      for(const p of matches){
        const b=action(p.name,()=>open(p))
        if(literal(p))b.append(tag('small',' · name matches'))
        rows.append(b)
      }
      if(canTrace(q)&&(!matches.length||!matches.some(p=>[p.name,...p.aliases].some(n=>n.toLowerCase()===q.toLowerCase())))){
        const search=action('Find “'+q+'” in WEB British',async()=>{
          stop()
          const turn=ticket
          request=new AbortController()
          status.textContent='Looking for this name in Scripture…'
          search.disabled=true
          try{
            const p=await traceName(s,q,request.signal)
            if(turn!==ticket||!dialog.open)return
            if(p)open(p)
            else status.textContent='No exact name matches in WEB British. Try another spelling.'
          }catch{if(turn===ticket)status.textContent='Scripture unavailable. Check your connection and try again.'}
          finally{search.disabled=false}
        })
        rows.append(search)
      }
    }
    input.oninput=render
    input.onkeydown=e=>{if(e.key==='Enter')rows.querySelector('button')?.click()}
    render()
    input.focus({preventScroll:true})
  }
  function open(p:Person,branch=0,from=0,preview=false){
    const top=header()
    if(!preview)access.select(p)
    const map=action('Star map',toMap)
    top.insertBefore(map,top.lastChild)
    const box=tag('div'),sky=tag('section'),content=tag('section'),title=tag('h2',p.name)
    title.tabIndex=-1
    box.className='figureGrid';sky.className='figureSky';content.className='figureContent'
    if(!branch&&!from&&saved.has(p.id))[branch,from]=saved.get(p.id)!
    const share=tag('a','Link to this figure')
    share.href='?view=figures&id='+encodeURIComponent(p.id)
    const links=tag('div')
    links.className='figureLinks'
    if(!literal(p))links.append(share)
    sky.append(tag('small',literal(p)?'Name matches · WEB British':'✦ Living Cosmos'),title)
    const orbit=tag('div')
    orbit.className='figureOrbit'
    orbit.setAttribute('role','group')
    orbit.setAttribute('aria-label','Explore '+p.name)
    sky.append(orbit,links)
    box.append(sky,content);dialog.append(box)
    title.focus({preventScroll:true});title.scrollIntoView({block:'nearest'})
    request=new AbortController()
    const {signal}=request
    const turn=ticket
    const records=catalogue()
    const edition=available(s)
    const names=['Scripture','Typology & themes','Tradition','Worship']
    const wait=tag('p','Gathering readings…')
    wait.role='status'
    content.append(wait)
    s.index(edition,signal).then(()=>{
      if(turn!==ticket||!dialog.open)return
      const {ids,typology,tradition,worship,reason}=branches(p,s,records)
      const parts=[[],typology,tradition,worship]
      const counts=[p.paths.length,typology.length,tradition.length,worship.length]
      const controls=names.map((name,i)=>{
        const b=action('',()=>show(i,0,true))
        b.append(tag('strong',name),' ',tag('span',i===2&&!counts[i]?'Find Fathers':String(counts[i])))
        orbit.append(b)
        return b
      })
      function show(index:number,offset:number,focus=false){
        branch=index;from=offset;saved.set(p.id,[index,offset])
        controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===branch)))
        const heading=tag('h3',index===2&&!counts[index]?'Tradition · Find the Fathers':names[index]+' · '+counts[index])
        heading.tabIndex=-1
        content.replaceChildren(heading)
        dialog.scrollTop=0
        const read=(hash:string)=>access.read(hash,p,()=>open(p,branch,from))
        const cards=tag('div')
        cards.className='figureCards'
        if(!index){
          content.append(tag('p',literal(p)?'Exact name matches in WEB British. Different people can share a name. Check each passage in context.':'Selected passages in WEB British. Open a scene to read it in context.'))
        }else if(counts[index]){
          content.append(tag('p',[
            '', 'Explore readings that connect biblical images and events. These are interpretations.',
            'Open a reading for its author, source and qualifications.',
            'Open a service to see its church, date, readings and source.'][index]))
          if(index===2)content.append(tag('small','Some readings share only a theme or passage. They may concern someone else.'))
          if(index===3)content.append(tag('small','These services share a reading with the Scripture tab. The feast may honour someone else.'))
        }
        content.append(cards)
        if(index===2&&access.writings){
          const extra=tag('details')
          const summary=tag('summary','Find the Fathers on these passages')
          extra.append(summary)
          content.insertBefore(extra,cards)
          if(!counts[index]){summary.textContent='Living Catena · On these passages';extra.open=true}
          extra.ontoggle=async()=>{
            if(!extra.open||extra.childElementCount>1)return
            const note=tag('p','Checking the Living Catena…')
            extra.append(note)
            try{
              const [archive,rows]=await Promise.all([access.writings!.directory(signal),readings()])
              if(signal.aborted)return
              const units=new Map(archive.units.map(u=>[u.digest,u]))
              const hits=rows.flatMap(([digest,n,name,vs,comment,other=[]])=>{
                const u=units.get(digest)
                const ranges:[string,string[]][]=[[name,vs],...other]
                const match=ranges.find(([,v])=>v.some(id=>ids.has(id)))
                if(!match||!u)return []
                const a=external((u.voice?.author??archive.periods[u.period]!.name)+' · '+u.title+' · ¶'+n,writingLink(u,n))
                const row=tag('article')
                row.append(tag('small','Shared verses · '+match[0]),a,tag('p',comment))
                if(u.voice)row.append(tag('small',[u.voice.status,...u.voice.flags].join(' ')))
                return [row]
              })
              note.textContent=hits.length?hits.length+' comparisons on these verses. Their subject may differ. Paragraphs open in a new tab.':'No comparisons found on these verses. Try Fathers in the reader for printed references.'
              extra.append(...hits)
            }catch{note.textContent='Could not load the Catena. Reopen Tradition to retry.'}
          }
        }
        if(!counts[index])cards.append(tag('p',index===1?'No typology or themes are linked to this figure yet. A shared verse alone is not enough to identify a type.':index===2?'For printed references, open a passage and choose Fathers.':'No services in this selection share these passages.'),action('Return to Scripture',()=>show(0,0,true)))
        function inspect(c:Connection){
          const back=action('← '+p.name+' · '+names[index],()=>{
            detail.remove();box.hidden=false
            show(index,offset)
            const b=content.querySelector<HTMLButtonElement>('[data-ref="'+CSS.escape(c.id)+'"]')
            b?.focus();b?.scrollIntoView({block:'center'})
          })
          const detail=tag('section')
          detail.className='figureEvidence'
          top.after(detail)
          box.hidden=true
          detail.append(back)
          connectionDetail(detail,c,read,access.writings)
          detail.querySelector('h2')?.scrollIntoView({block:'nearest'})
        }
        const size=8
        const page=tag('div')
        page.className='figurePage'
        if(counts[index]!>size){
          const earlier=action('Previous',()=>show(index,offset-size,true)),later=action('Next',()=>show(index,offset+size,true))
          earlier.disabled=offset===0
          later.disabled=offset+size>=counts[index]!
          page.append(earlier,tag('span',(offset+1)+'–'+Math.min(offset+size,counts[index]!)+' of '+counts[index]),later)
          content.insertBefore(page,cards)
        }
        if(index){
          for(const c of parts[index]!.slice(offset,offset+size)){
            const b=action('',()=>inspect(c))
            b.dataset.ref=c.id
            const rite=c.observance?.rite
            const caption=c.kind==='fathers'?c.citation.split(' · ')[1]:
              rite==='OCA'?'Orthodox Church in America':rite==='USCCB'?'United States Conference of Catholic Bishops':c.observance?.name
            b.append(tag('small',reason(c)),tag('strong',c.title.replace(/^([A-Z]?\d+)\s*·?\s*/,'')))
            if(caption)b.append(tag('small',caption))
            b.append(tag('span',c.claim))
            cards.append(b)
          }
        }else for(const path of p.paths.slice(offset,offset+size)){
          const hash=pathHash(path),place=resolve(s.editions,hash)
          if(!place)continue
          const b=action('',()=>read(hash))
          const excerpt=tag('span')
          b.append(tag('strong',path.title),tag('small',path.label),excerpt)
          cards.append(b)
          void s.read(place,signal).then(()=>{
            const verses=s.editions[edition]!.books[place.book]!.chapters[place.chapter]!.verses
            const line=verses[place.verse!]!.text
            excerpt.textContent=line.length>148?line.slice(0,145).replace(/\s+\S*$/,'')+'…':line
          }).catch(()=>{excerpt.textContent='Preview unavailable. Open the passage to retry.'})
        }
        if(focus){heading.focus({preventScroll:true});heading.scrollIntoView({block:'nearest'})}
      }
      show(branch,from)
    }).catch(()=>{
      if(turn===ticket)content.replaceChildren(tag('p','Could not load the Scripture index.'),action('Try again',()=>open(p)))
    })
  }
  return {open,directory,stop}
}
