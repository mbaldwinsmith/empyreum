import { correction } from './correction'
import { bookEvidence, citation, mask, nativePlace, projection, shard, type Group, type Network, type Row } from './network'
import { Reader, type Place } from './reader'
import { reference } from './places'
import type { Scripture } from './scripture'

function element<K extends keyof HTMLElementTagNameMap>(tag:K,text:string) {
  const node=document.createElement(tag)
  node.textContent=text
  return node
}

export function credits(panel:HTMLElement,net:Network) {
  const info=element('p','Grouped by book. We used STEP numbering rules, edition checks and passage comparisons to locate readings. ')
  for (const [title,url] of [[net.source.credit,net.source.terms],[net.numbering.credit,net.numbering.source],
    ['CC BY 4.0',net.numbering.terms]] as const) {
    const link=element('a',title)
    link.href=url
    link.target='_blank'
    link.rel='noreferrer'
    info.append(link,' ')
  }
  panel.append(info)
}

export async function networkPanel(panel:HTMLElement,net:Network,groups:Group[],scripture:Scripture,
  focus:Place,signal:AbortSignal,go:(p:Place)=>void) {
  const edition=scripture.editions[focus.edition]!
  panel.append(element('h3','OpenBible.info · '+net.source.snapshot),element('p',
    'Source suggestions in their original direction. The addresses below open in '+edition.title+
    ' unless another edition is named. Numbering and wording can differ. Votes are recorded for provenance only.'))
  credits(panel,net)
  const body=element('section','Checking references…')
  panel.append(body)
  try {
    const first=groups[0]!
    const data=first.rows.length ? [] : await shard(net,first.source,signal)
    const rows=new Map<number,Row>()
    for (const g of groups) {
      const items=g.rows.length?g.rows:bookEvidence(data,g)
      if (items.length!==g.out+g.into) throw new Error('Incomplete group')
      for (const row of items) rows.set(row[0],row)
    }
    const bit=mask(net,edition.source.snapshot)
    const all=Array.from(rows.values())
    const matching=all.filter(row=>row[2]&bit)
    if (matching.length) await scripture.index(focus.edition,signal)
    signal.throwIfAborted()
    let entries=all
    const nav=element('div','')
    nav.className='row'
    const previous=element('button','Previous')
    const next=element('button','Next')
    const status=element('span','')
    status.setAttribute('role','status')
    const list=element('div','')
    const filter=element('button','Matching addresses · '+matching.length)
    filter.hidden=!matching.length || matching.length===all.length
    nav.append(previous,status,next,filter)
    body.replaceChildren(nav,list)
    function show(offset:number) {
      previous.disabled=offset===0
      next.disabled=offset+8>=entries.length
      previous.onclick=()=>show(offset-8)
      next.onclick=()=>show(offset+8)
      filter.onclick=()=>{
        entries=entries===all?matching:all
        filter.textContent=entries===all?'Matching addresses · '+matching.length:'All rows · '+all.length
        show(0)
      }
      status.textContent=(offset+1)+'–'+Math.min(offset+8,entries.length)+' of '+entries.length
      list.replaceChildren()
      for (const row of entries.slice(offset,offset+8)) {
        const [line,votes,bits,a,c]=row
        const card=element('div','')
        card.className='sourceRow'
        card.append(element('strong',citation(net,row)),element('small','Source line '+line+' · Votes '+votes))
        const parts=net.spans[line]??[row]
        for (const [code,ch,start,end,note] of net.cautions) {
          const v=row[5]
          if ((net.books[a]![1]===code && c===ch && v>=start && v<=end) ||
            parts.some(([,,,,,,book,h,lo,k,hi])=>net.books[book]![1]===code && ch>=h && ch<=k && (ch>h||lo<=end) && (ch<k||hi>=start))) {
            card.append(element('small',note))
          }
        }
        function readings(index:number) {
          const r=new Reader(scripture.editions,{edition:index,book:0,chapter:0,verse:null})
          const native=parts.map(projection(net,r.edition.source.snapshot))
          const [,,,a,c,v]=native[0]!
          if (index!==focus.edition || native.some((dest,j)=>dest.some((n,i)=>n!==parts[j]![i]))) {
            card.append(element('small','Reading in '+r.edition.title+' · native numbering'))
          }
          function read(place:Place) {
            const button=element('button',reference(r.editions,place))
            button.onclick=()=>go(place)
            card.append(button)
          }
          read(nativePlace(net,r,a,c,v))
          card.append(' → ')
          for (const [,,,,,,b,d,w,e,u] of native) for (let j=d;j<=e;j++) {
            const p=nativePlace(net,r,b,j,j===d?w:1)
            const end=j===e?u-1:r.edition.books[p.book]!.chapters[p.chapter]!.verses.length-1
            if (end>p.verse!) p.end=end
            read(p)
          }
        }
        if (bits&bit) readings(focus.edition)
        else {
          card.append(element('p','Book connection only here. Numbering or coverage needs review in this edition.'))
          for (const [index,item] of scripture.listings.entries()) {
            if (!(bits&mask(net,item.source.snapshot))) continue
            const alternate=element('button','Show in '+item.title)
            alternate.onclick=async()=>{
              alternate.disabled=true
              try {
                await scripture.index(index,signal)
                if (signal.aborted || !card.isConnected) return
                readings(index)
                alternate.remove()
              } catch {
                alternate.disabled=false
                alternate.textContent='Retry '+item.title
              }
            }
            card.append(alternate)
          }
        }
        card.append(correction({id:'openbible/'+line,revision:net.source.sha256,claim:citation(net,row)}))
        list.append(card)
      }
    }
    show(0)
  } catch {
    if (!signal.aborted) body.textContent='Could not verify these references. Close and reopen to retry.'
  }
}
