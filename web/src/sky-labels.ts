import {density} from './density'

type Point={x:number,y:number}
type Star=Point & {name:string,id:string,visible:boolean,colour:string}
export type Box=Point & {w:number,h:number}
const overlaps=(a:Box,b:Box,gap=3)=>2*Math.abs(a.x-b.x)<a.w+b.w+2*gap&&2*Math.abs(a.y-b.y)<a.h+b.h+2*gap

export function titleFor(name:string,zoom:number){
  const parts=name.replace(/^(\p{S} )?\d{2,}\s+(?=\p{L})/u,'$1').split(' · ')
  if(parts[2]&&/^\d{4}$/.test(parts[2])&&zoom<3)return parts[1]+' · '+parts[0]
  if(/^[A-Z]+\d+$/.test(parts[0]!)&&parts[2]&&zoom<3)
    return parts[0]+' · '+parts[2]+(zoom>=1.5?' · '+parts[1]:'')
  const address=parts.find(p=>/ \d+:\d+/.test(p))
  const head=parts[0]!
  const short=/^[A-Z]+\d+$/.test(head)?parts[1]??head:head
  if(zoom>=3)return name
  if(address&&address!==short)return short+(zoom<1.5?'':' · '+(zoom<2?address.split(':')[0]:address))
  return zoom<1.5?short:parts.slice(0,2).join(' · ')
}

export function placeLabel(p:Point,w:number,h:number,width:number,height:number,
                           occupied:Box[],stars:Box[],important:boolean,badge:boolean,hub=false){
  const d=h/2+14
  const options=[[0,d],[0,-d],[w/2+15,0],[-w/2-15,0]]
  if(hub&&height<340&&width<360)options.splice(0,2,[0,-d],[0,d])
  if(badge)options.unshift([0,0])
  if(important)for(const y of [d,-d,d+25,-d-25,0,d+49,-d-49,d+73,-d-73])
    for(const dx of [0,27,-27,51,-51])options.push([dx,y])
  if(hub)for(const y of [h/2+8,height-h/2-8,h/2+40])options.push([0,y-p.y])
  for(const [dx,dy] of options){
    const x=Math.max(5+w/2,Math.min(width-w/2-5,p.x+dx!)),y=p.y+dy!
    const box={x,y,w,h}
    if(y<h/2+4||y>height-h/2-4||w>width-10)continue
    if(Math.abs(x-p.x)>(important?Math.max(58,w/2+16):10))continue
    if(occupied.some(b=>overlaps(box,b))||stars.some(b=>overlaps(box,b,1)))continue
    if(!(badge&&x===p.x&&y===p.y)&&overlaps(box,{...p,w:19,h:19},1))continue
    return box
  }
}

export function drawLabels(layer:HTMLElement,labels:HTMLElement[]){
  const overlay=document.createElement('canvas')
  overlay.style.cssText='position:absolute;inset:0;width:100%;height:100%'
  layer.prepend(overlay)
  const pen=overlay.getContext('2d')!
  const sizes=new Map<string,number>()
  const preview=document.getElementById('skyPreview')!
  const redraw=()=>window.dispatchEvent(new Event('sky-density'))
  new ResizeObserver(redraw).observe(preview)
  return (width:number,height:number,dots:Star[],lookup:Map<string,Star>,selected:string,
    neighbours:Map<string,number>,accent:Set<string>|undefined,hover:string,pin:string,zoom:number,focus:boolean)=>{
    const ratio=Math.min(devicePixelRatio,2)
    if(overlay.width!==Math.round(width*ratio)||overlay.height!==Math.round(height*ratio)){
      overlay.width=Math.round(width*ratio);overlay.height=Math.round(height*ratio)
    }
    pen.setTransform(ratio,0,0,ratio,0,0)
    pen.clearRect(0,0,width,height)
    const viewport=layer.getBoundingClientRect(),occupied:Box[]=[]
    for(const id of ['camera','skyNav','layouts','skyPreview','christ','skyState']){
      const el=document.getElementById(id)!
      if(el.hidden||el.style.visibility==='hidden')continue
      const r=el.getBoundingClientRect()
      if(r.width&&r.height)occupied.push({x:r.left-viewport.left+r.width/2,y:r.top-viewport.top+r.height/2,w:r.width+4,h:r.height+4})
    }
    const line=(a:Point,b:Point,colour:string,size:number)=>{
      pen.beginPath();pen.moveTo(a.x,a.y);pen.lineTo(b.x,b.y)
      pen.strokeStyle=colour;pen.lineWidth=size;pen.stroke()
    }
    const active=(id:string)=>accent?.has(id)??neighbours.has(id)
    const hub=lookup.get(selected)
    const blocked=occupied.slice()
    const trace=neighbours.has(hover)?hover:neighbours.has(pin)?pin:''
    const endpoints=[...neighbours.keys()].map(id=>lookup.get(id)!).filter(Boolean)
    if(hub)for(const d of endpoints){
      const hot=d.id===trace
      const colour=hot?'#fff3be':trace?'#9ebbe52b':active(d.id)?'#ffd58abf':focus?'#a1c5f313':'#b3ceff45'
      line(hub,d,colour,hot?2.4:active(d.id)?1.25:.8)
    }
    const ring=(d:Star,r:number,color:string,stroke:number)=>{
      pen.beginPath();pen.arc(d.x,d.y,r,0,Math.PI*2)
      pen.strokeStyle=color;pen.lineWidth=stroke;pen.stroke()
    }
    for(const d of endpoints)if(d.visible){
      if(active(d.id))ring(d,8,'#ffdb90',1.5)

    }
    if(hub?.visible){
      pen.shadowBlur=10;pen.shadowColor='#ffd189'
      ring(hub,13,'#ffda89',2);ring(hub,16,'#ffd78e70',1)
      pen.shadowBlur=0
    }
    const target=lookup.get(hover||pin)
    if(target?.visible&&target!==hub)ring(target,11,'#fff6da',2)
    const level=(d:Star)=>d===hub?6:d===target?5:active(d.id)?4:neighbours.has(d.id)?2:1
    const ordered=dots.filter(d=>d.visible).sort((a,b)=>level(b)-level(a))
    const anchors=ordered.filter(d=>d===hub||active(d.id))
    const compact=width<510
    const titles=anchors.map(d=>titleFor(d.name,1))
    const extra=density==='Minimal'||focus?0:density==='Detailed'?16:density==='Balanced'?4:
      zoom<.85||compact&&accent?0:Math.min(8,Math.floor(width*height*zoom/125000))
    let count=0,secondary=0
    for(const d of ordered){
      const main=d===hub,current=active(d.id),primary=main||current,n=neighbours.get(d.id)
      if(!primary&&d!==target&&(secondary>=extra||accent&&!n||zoom<.85))continue
      if(count>=labels.length)break
      const obstacles=(primary?anchors:ordered).filter(b=>b!==d&&Math.abs(b.y-d.y)<135).map(b=>({x:b.x,y:b.y,w:b===hub?30:23,h:b===hub?30:23}))
      const name=titleFor(d.name,zoom)
      const covered=blocked.some(b=>overlaps(b,{x:d.x,y:d.y,w:12,h:12}))
      const short=titleFor(d.name,1)
      const duplicate=titles.indexOf(short)!==titles.lastIndexOf(short)
      const parts=d.name.split(' · ')
      const edition=duplicate&&parts[0]===short&&parts[1]?short+' · '+parts[1].split(/[ –-]/)[0]:name
      const code=/^[A-Z]+\d+$/.test(parts[0]!)?parts[0]:undefined
      const choices=main?[d.name,titleFor(d.name,1)]:current&&(density==='Minimal'||zoom<.85||width<350&&anchors.length>=7&&zoom<1.15)?[]:[edition,name,short,...(code&&current?[code]:[])]
      if(n&&current)choices.push('')
      if(covered&&current)choices.splice(0,choices.length,'')
      if(!primary&&d===target&&n)choices.push('')
      const label=labels[count]!
      for(const title of new Set(choices)){
        const badge=!title
        const text=n?String(n)+(title?' · '+title:''):title
        const font=badge?'bold 13px system-ui':(main?(compact?16:19):compact?14:16)+'px Georgia, serif'
        pen.font=font
        const key=font+text
        if(sizes.size>4096)sizes.clear()
        if(!sizes.has(key))sizes.set(key,Math.ceil(pen.measureText(text).width))
        const max=main?width*.84:Math.min(width*(compact?.65:.45),zoom>=3?390:zoom>=1.5?265:201)
        const w=Math.max(badge?23:0,sizes.get(key)!+12)
        if(w>max&&!main)continue
        if(w>max&&title!==choices.at(-1))continue
        const box=placeLabel(d,Math.min(w,max),main?28:24,width,height,occupied,obstacles,primary,badge,main)
        if(!box)continue
        const {x,y}=box
        if(covered&&current){
          const length=Math.hypot(x-d.x,y-d.y)
          ring({ ...d,x:x+15*(d.x-x)/length,y:y+15*(d.y-y)/length },3,'#ffdf9b',1.5)
        }
        if(Math.abs(d.x-x)>2||Math.abs(d.y-y)>32){
          const length=Math.hypot(x-d.x,y-d.y)
          const start={x:d.x+(x-d.x)*9/length,y:d.y+(y-d.y)*9/length}
          line(start,box,'#051122',3)
          line(start,box,current||main?'#ffe0a1':'#bfdaff',1.3)
        }
        delete label.dataset.fly
        label.hidden=false
        label.dataset.id=d.id
        label.textContent=text
        label.className=main?'highlight':n?'neighbour'+(current?' current':'')+(badge?' badge':''):''
        label.classList.toggle('traced',d.id===trace||d.id===hover)
        label.style.cssText='font:'+font+';width:'+box.w+'px;height:'+box.h+'px;transform:translate('+x+'px,'+y+'px) translate(-50%,-50%)'
        label.style.setProperty('--dx',d.x-x+'px')
        label.style.setProperty('--dy',d.y-y+'px')
        if(!primary&&d.colour)label.style.color=d.colour
        occupied.push(box);count++
        if(!primary)secondary++
        break
      }
    }
    // A distant endpoint stays on its own ray. The arrow flies there without
    // changing the passage. Avoid the camera, preview and all visible captions.
    if(hub?.visible)for(const d of endpoints){
      if(d.visible||!active(d.id)||count>=labels.length)continue
      const dx=d.x-hub.x,dy=d.y-hub.y,length=Math.hypot(dx,dy)
      const ux=dx/length,uy=dy/length
      const n=neighbours.get(d.id)!
      const w=n<10?40:52,h=26
      const limit=Math.min((ux>0?width-hub.x-w/2-5:hub.x-w/2-5)/Math.abs(ux||1e-8),
        (uy>0?height-hub.y-h/2-5:hub.y-h/2-5)/Math.abs(uy||1e-8))
      // Move a chip a few pixels to the side only when a control blocks
      // the entire available segment. Keep a line to its exact direction.
      let placed=false
      for(const shift of [0,-14,14,-28,28]){
        if(placed)break
        for(let t=limit;t>42;t-=6){
          const x=hub.x+t*ux-shift*uy,y=hub.y+t*uy+shift*ux
          if(x<w/2+4||y<h/2+4||x>width-w/2-4||y>height-h/2-4)continue
          const box={x,y,w,h}
          if(occupied.some(b=>overlaps(box,b))||anchors.some(a=>overlaps(box,{x:a.x,y:a.y,w:20,h:20})))continue
          const label=labels[count++]!
          label.dataset.fly='true'
          label.dataset.id=d.id
          label.hidden=false
          label.className='neighbour current direction'+(d.id===trace?' traced':'')
          label.textContent=String(n)
          if(shift)line(box,{x:hub.x+t*ux,y:hub.y+t*uy},'#ffdb90',1.4)
          label.style.cssText='width:'+w+'px;height:'+h+'px;transform:translate('+x+'px,'+y+'px) translate(-50%,-50%)'
          label.style.setProperty('--angle',Math.atan2(dy,dx)+'rad')
          occupied.push(box)
          placed=true
          break
        }
      }
    }
    if(!focus&&zoom>=.85)for(const d of endpoints){
      if(!d.visible||active(d.id)||occupied.some(b=>overlaps(b,{x:d.x,y:d.y,w:14,h:14})))continue
      ring(d,6,trace?'#b6d8ff3d':'#b6d8ff73',1)
    }
    for(let i=count;i<labels.length;i++)labels[i]!.hidden=true
  }
}
