import {tag,action} from './guide'
import {catalogue,citationCard,documentCard,documentsFor,sourceCredits,type Reception} from './reception'

export const fold=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('æ','ae').replaceAll('ς','σ').trim()

export function group(parent:HTMLElement,name:string) {
  const section=tag('section')
  section.hidden=true
  const heading=tag('h3',name)
  section.append(heading)
  parent.append(section)
  const add=(...children:(Node|string)[])=>{
    section.hidden=false
    section.append(...children)
  }
  function page<T>(items:T[],render:(item:T)=>HTMLElement) {
    if (!items.length) return
    heading.textContent=name+' · '+items.length.toLocaleString('en-GB')
    let i=0
    function next(){
      const batch=items.slice(i,i+6).map(render)
      add(...batch)
      if(i) {if(batch[0]!.tabIndex<0)batch[0]!.tabIndex=-1;batch[0]!.focus()}
      i+=batch.length
      if(i<items.length){
        const more=action('More · '+name,()=>{more.remove();next()})
        add(more)
      }
    }
    next()
  }
  return {add,page}
}

export function witnesses(root:HTMLElement,data:Reception,query:string,open:(h:string)=>void) {
  group(root,'Reading room').page(documentsFor(data,query),r=>documentCard(r))
  const hits=catalogue(data).search({text:query,author:''})
  if(hits.length){
    const results=group(root,'Patristic index')
    results.add(tag('p','Index attributions. Check the cited text before drawing conclusions.'),sourceCredits(data))
    results.page(hits,h=>citationCard(data,h.group,h.entry,open))
  }
}
