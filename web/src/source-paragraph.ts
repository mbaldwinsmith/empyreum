import {loadUnit} from './history-panel'
import type {Unit} from './history'
import {tag,action,external} from './guide'

export function paragraph(resolve:()=>Promise<Unit|undefined>,p:number,signal:AbortSignal){
  const text=tag('details'),content=tag('div')
  text.append(tag('summary','Read paragraph '+p),content)
  async function show(){
    const status=tag('p','Checking source…')
    status.role='status'
    content.replaceChildren(status)
    try{
      const unit=await resolve()
      if(!unit || signal.aborted)throw Error()
      await loadUnit(unit,signal)
      if(signal.aborted)return
      const lines=unit.paragraphs
      if(!lines[p-1])throw Error()
      const credit=tag('p',unit.credit)
      credit.className='sourceCredit'
      content.replaceChildren(tag('blockquote',lines[p-1]),credit)
      const context=tag('details')
      context.append(tag('summary','Surrounding paragraphs'))
      for(const i of [p-1,p+1])if(lines[i-1])context.append(tag('p','¶'+i+' · '+lines[i-1]))
      if(context.childElementCount>1)content.append(context)
      if(unit.anf && unit.anf.length>1){
        const files=tag('details')
        files.append(tag('summary','Source files for this work'))
        for(const file of unit.anf)files.append(external(file.path,file.url))
        content.append(files)
      }else content.append(external('Source transcription',unit.url))
      if(unit.voice?.reference)content.append(external('Attribution evidence',unit.voice.reference))
    }catch{
      if(!signal.aborted)content.replaceChildren(tag('p','The paragraph could not be verified.'),action('Retry paragraph',show))
    }
  }
  text.ontoggle=()=>{if(text.open&&!content.childElementCount)void show()}
  return text
}
