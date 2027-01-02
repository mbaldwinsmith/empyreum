import {tag,external} from './guide'
import type {Parallel} from './concordance'

export type Extract={
  text:string, speaker:string, rendering:string, credit:string, locator:string, source:string,
  original?:string, translationVersion?:string
}

export function parallelKey([id,p,label]:Parallel){
  return [id,p,label].join('/')
}

let last:HTMLElement|null=null
let index:Record<string,Extract>={}

export function excerpt(key:string):Extract|undefined {
  const node=document.getElementById('catena-excerpts')
  if(!node)return
  if(last!==node){
    index={}
    last=node
    try{index=JSON.parse(node.textContent??'')}catch{return}
  }
  return index && Object.hasOwn(index,key)?index[key]:undefined
}

export function showExcerpt(parent:HTMLElement,key:string){
  const e=excerpt(key)
  if(!e)return false
  const figure=tag('figure')
  figure.className='sourceExcerpt'
  const caption=tag('figcaption')
  caption.append(tag('strong',e.speaker),tag('small',e.rendering))
  figure.append(tag('blockquote',e.text),caption)
  const evidence=tag('details')
  evidence.append(tag('summary','Edition and source'),tag('p',e.locator),tag('p',e.credit))
  if(e.original){
    const span=tag('p',e.original)
    span.lang=e.rendering.endsWith('Greek')?'grc':e.rendering.endsWith('Latin')?'la':'und'
    span.dir='auto'
    evidence.append(tag('small','Original wording · selection'),span,tag('small',e.translationVersion))
  }
  if(e.source.startsWith('https://'))evidence.append(external('Check source',e.source))
  figure.append(evidence)
  parent.append(figure)
  return true
}
