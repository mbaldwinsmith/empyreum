import {action,tag} from './guide'
import './pilgrim.css'

// These controls use the original camera and selection. No second copy of
// map state is kept, including while the reader occupies the list's space.
export function thumbControls(closePreview:()=>void){
  for(const [barId,targetId] of [['skyNav','stars'],['verseNav','fieldBook']] as const){
    const bar=document.getElementById(barId)!
    const list=action('List',()=>{
      closePreview()
      const picker=document.getElementById(targetId)!
      if(!picker.getClientRects().length)return
      picker.focus({preventScroll:true})
      picker.scrollIntoView({block:'nearest'})
    })
    list.title='Open the text selection controls'
    list.setAttribute('aria-label',barId==='skyNav'?'List of stars':'List of books')
    list.dataset.list=''
    list.setAttribute('aria-controls',targetId)
    bar.append(list)
    const pan=action('Pan',()=>{
      const active=pan.getAttribute('aria-pressed')!=='true'
      pan.setAttribute('aria-pressed',String(active))
      hint.textContent=active?'Drag with one finger to pan. Turn Pan off to rotate.':'Drag to rotate.'
    })
    pan.dataset.pan=''
    pan.setAttribute('aria-pressed','false')
    pan.title='Pan with one finger instead of rotating'
    const hint=tag('span')
    hint.className='pilgrimStatus'
    hint.role='status'
    bar.append(pan,hint)
    const back=action('Return to map',()=>{
      const canvas=document.getElementById(barId==='skyNav'?'space':'verseCanvas')!
      canvas.scrollIntoView({block:'center'})
      canvas.focus({preventScroll:true})
    })
    back.className='toSky'
    document.getElementById(targetId)!.parentElement!.after(back)
  }
}
