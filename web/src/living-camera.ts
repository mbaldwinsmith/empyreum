import {starTaps} from './cosmos'
import {navigation} from './sky-navigation'
import {preview,excerpt} from './sky-preview'
import {tag,action} from './guide'
import type {Path} from './living-model'
import type {Scripture} from './scripture'

export function livingCamera(scene:HTMLElement,paths:Path[],s:Scripture|undefined,open:(i:number)=>void,inspect:(i:number)=>void){
  const viewport=tag('div'),toolbar=tag('div')
  viewport.className='lcWindow'
  viewport.tabIndex=0
  viewport.setAttribute('aria-label','Living Cosmos map. Drag to pan. Select a card to read. Select it again or double-click to switch.')
  toolbar.className='lcCamera'
  const back=action('← View',()=>{}),focus=action('Focus',()=>{})
  back.dataset.back=''
  back.title='Previous camera position'
  back.setAttribute('aria-label','Back to previous camera view')
  focus.dataset.focus=''
  focus.title='Centre the nearest card'
  const less=action('−',()=>nav.zoom(1/1.25)),more=action('+',()=>nav.zoom(1.25))
  less.setAttribute('aria-label','Zoom out')
  more.setAttribute('aria-label','Zoom in')
  toolbar.append(back,focus,less,more,action('Reset',()=>nav.reset()))
  const note=action('',()=>{})
  note.className='lcNote';note.hidden=true
  scene.before(toolbar,viewport)
  viewport.append(scene,note)
  const taps=starTaps()
  const pick=(id:string,double=false)=>taps.pick(id,double,()=>inspect(+id),()=>open(+id))
  const cards=Array.from(scene.querySelectorAll<HTMLButtonElement>('.lcStar'))
  const show=preview(note,(id,signal)=>{
    const hash=paths[+id]!.star.links.find(([,url])=>url.startsWith('#v1/'))?.[1]
    return s&&hash?excerpt(s,hash,signal):Promise.resolve('')
  },id=>pick(id))
  note.addEventListener('pointerdown',e=>e.stopPropagation())
  const centre=(i:number)=>{
    const r=cards[i]!.getBoundingClientRect(),box=viewport.getBoundingClientRect()
    return [r.left+r.width/2-box.left,r.top+r.height/2-box.top] as const
  }
  const closest=()=>{
    let index=0,dist=Infinity
    cards.forEach((_,i)=>{
      const [x,y]=centre(i),d=Math.hypot(x-viewport.clientWidth/2,y-viewport.clientHeight/2)
      if(d<dist){dist=d;index=i}
    })
    return index
  }
  const fly=(id:string)=>{
    const [x,y]=centre(+id)
    const scale=Math.min(2.4,viewport.clientWidth*.86*nav.view.zoom/cards[+id]!.getBoundingClientRect().width)
    nav.centre(id,x,y,scale,true)
  }
  function draw(){
    const v=nav.view
    viewport.classList.toggle('magnified',v.zoom>1||v.focus)
    scene.dataset.depth=v.zoom<.9?'wide':v.zoom<1.35?'normal':'near'
    scene.style.transform='translate('+v.x+'px,'+v.y+'px) scale('+v.zoom+')'
    const index=closest()
    cards.forEach((b,i)=>b.classList.toggle('dim',v.focus&&i!==index))
    const {star,why}=paths[index]!
    const summary=star.body[0]??why
    const short=summary.length>120?summary.slice(0,119).replace(/\s+\S*$/,'')+'…':summary
    if(v.zoom>=1.35||v.focus)show(String(index),star.name,v.zoom>=1.8?short:why)
    else show()
  }
  const nav=navigation(viewport,toolbar,{flat:true,limit:4,draw,fly:id=>pick(id,true),focus:()=>fly(String(closest())),
    hit:e=>{
      const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('button')
      return b&&cards.includes(b)?String(cards.indexOf(b)):''
    },
    tap:id=>{if(id)pick(id)}
  })
  for(const [i,card] of cards.entries()){
    card.onclick=e=>{if(!e.detail)pick(String(i))}
    card.onfocus=()=>{
      if(!card.matches(':focus-visible'))return
      const [x,y]=centre(i)
      if(x<0||y<0||x>viewport.clientWidth||y>viewport.clientHeight)fly(String(i))
    }
  }
  return ()=>{
    nav.stop();nav.cancelTap();show()
    viewport.before(scene)
    viewport.remove();toolbar.remove();note.remove()
    scene.style.transform=''
  }
}
