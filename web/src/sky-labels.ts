import type {Island} from './star-groups'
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

type Leader={start:Point,end:Point}
// Clip a segment against the two axes of a padded label rectangle.
export function crosses(start:Point,end:Point,b:Box){
  let lo=0,hi=1
  for(const k of ['x','y'] as const){
    const r=(k==='x'?b.w:b.h)/2+1
    const delta=end[k]-start[k],gap=b[k]-start[k]
    if(!delta){if(Math.abs(gap)>r)return false;continue}
    const a=(gap-r)/delta,c=(gap+r)/delta
    lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c))
    if(lo>hi)return false
  }
  return true
}

export function placeLabel(p:Point,w:number,h:number,width:number,height:number,
                           occupied:Box[],stars:Box[],important:boolean,badge:boolean,hub=false,leaders?:Leader[]){
  const d=h/2+14
  const options=[[0,d],[0,-d],[w/2+15,0],[-w/2-15,0]]
  if(hub&&width<510)options.splice(0,2,[0,-d],[0,d])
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
    if(leaders&&!badge){
      if(Math.abs(dy!)>56||Math.hypot(dx!,dy!)>Math.max(70,w/2+18))continue
      if(occupied.some(b=>crosses(p,box,b))||leaders.some(l=>crosses(l.start,l.end,box)))continue
      if(stars.some(b=>crosses(p,box,b)))continue
    }
    return box
  }
}

export function drawLabels(layer:HTMLElement,labels:HTMLElement[],fly:(g:Island)=>void){
  const headings:HTMLButtonElement[]=[]
  const overlay=document.createElement('canvas')
  overlay.style.cssText='position:absolute;inset:0;width:100%;height:100%'
  layer.prepend(overlay)
  const pen=overlay.getContext('2d')!
  const sizes=new Map<string,number>()
  const preview=document.getElementById('skyPreview')!
  const redraw=()=>window.dispatchEvent(new Event('sky-density'))
  new ResizeObserver(redraw).observe(preview)
  return (width:number,height:number,dots:Star[],lookup:Map<string,Star>,selected:string,
    neighbours:Map<string,number>,accent:Set<string>|undefined,hover:string,pin:string,zoom:number,focus:boolean,islands:Island[])=>{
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
    const dense=endpoints.length>12
    const compact=width<510
    const elRings=!!overlay.closest('.empyrean')
    const overview=islands.length>1&&zoom<(compact?1.5:1.35)
    const palette=new Map<string,string>()
    const leaders:Leader[]=[]
    let headingCount=0
    pen.font=(compact?16:19)+'px Georgia, serif'
    const caption=hub?.visible&&placeLabel(hub,Math.min(width*.84,Math.ceil(pen.measureText(hub.name).width)+12),28,width,height,occupied,[],true,false,true)
    const hubSpace:Box[]=hub?.visible?[{x:hub.x,y:hub.y,w:34,h:34}]:[]
    if(caption)hubSpace.push(caption)
    for(const group of islands){
      const points=group.ids.flatMap(id=>lookup.get(id)??[])
      if(!points.length)continue
      for(const p of points)palette.set(p.id,group.colour)
      const xs=points.map(d=>d.x),ys=points.map(d=>d.y)
      const x=(Math.max(...xs)+Math.min(...xs))/2,y=(Math.max(...ys)+Math.min(...ys))/2
      const rx=(Math.max(...xs)-Math.min(...xs))/2+14,ry=(Math.max(...ys)-Math.min(...ys))/2+14
      if(x+rx<0||x-rx>width||y+ry<0||y-ry>height)continue
      const colour=group.colour
      const radius=Math.max(rx,ry)*1.4
      const glow=pen.createRadialGradient(x,y,0,x,y,radius)
      glow.addColorStop(0,colour+(overview?'32':'17'))
      glow.addColorStop(1,colour+'00')
      pen.fillStyle=glow
      pen.fillRect(x-radius,y-radius,radius*2,radius*2)
      if(!overview)continue
      pen.beginPath()
      pen.ellipse(x,y,rx*1.1,ry*1.1,0,0,2*Math.PI)
      pen.setLineDash([2,5])
      pen.strokeStyle=colour+'73'
      pen.lineWidth=1
      pen.stroke()
      pen.setLineDash([])
      pen.font='500 '+(compact?13:14)+'px system-ui'
      let name=group.name.split(', via ')[0]!.replace(/\s+\([^)]*\)$/, '')
      const suffix=' · '+points.length
      const limit=(compact?width*.317:width*.27)-18
      const wrap=compact&&pen.measureText(name+suffix).width>limit&&!!group.key&&!group.key.startsWith('Book · ')
      if(wrap)pen.font='500 12px system-ui'
      if(compact&&pen.measureText(name+suffix).width>limit){
        name=name.replace('Corinthians','Cor').replace('Revelation','Rev').replace('Matthew','Matt')
          .replace('Genesis','Gen').replace('Hebrews','Heb').replace('Romans','Rom').replace('Other links','Other')
      }
      if(pen.measureText(name+suffix).width>limit)name=name.split(' of ')[0]!
      let first=''
      if(wrap){
        const words=name.split(' ')
        while(words.length>1&&pen.measureText((first+' '+words[0]).trim()).width<=limit)
          first=(first+' '+words.shift()).trim()
        name=words.join(' ')
      }
      let title=name+suffix
      while(name.length>1&&pen.measureText(title).width>limit){
        name=name.slice(0,-1).trimEnd()
        title=name+'…'+suffix
      }
      const w=Math.ceil(Math.max(pen.measureText(first).width,pen.measureText(title).width))+18
      if(first)title=first+'\n'+title
      const h=compact?(first?29:26):31
      const sign=y<height/2?1:-1
      const offset=ry+7
      const choices=[y+sign*offset,y-sign*offset,y+sign*(offset-5),y-sign*(offset-5),y+26,y-26,y+55,y-55,y+83,y-83,y+112,y-112,y]
      const candidates=choices.flatMap(top=>[0,12,-12,24,-24,46,-46,68,-68,94,-94].map(dx=>({
        x:Math.max(w/2+5,Math.min(width-w/2-5,x+dx)),y:top,w,h
      }))).filter(box=>box.y>=h/2+4&&box.y<=height-h/2-4&&
        ![...occupied,...hubSpace].some(b=>overlaps(b,box)))
      const packed=compact&&islands.length>8&&islands.length<=14&&zoom===1&&hub&&
        Math.abs(hub.x-width/2)<1&&Math.abs(hub.y-height/2)<1
      const cell={x:(Math.floor(x/width*3)+.5)*width/3,y:([.065,.25,.55,.66,.85][Math.floor(y/height*5)]??.5)*height,w,h}
      const fits=packed&&cell.x>=w/2&&cell.x<=width-w/2&&cell.y>=h/2&&cell.y<=height-h/2&&
        ![...occupied,...hubSpace].some(b=>overlaps(b,cell))
      const free=fits?cell:candidates.find(b=>Math.abs(b.x-x)<28&&!endpoints.some(d=>overlaps(b,{x:d.x,y:d.y,w:10,h:10},0)))??
        candidates.find(b=>Math.abs(b.x-x)<30&&Math.abs(b.y-y)>21)??candidates[0]
      if(!free)continue
      const {x:xx,y:yy}=free
      if(Math.abs(yy-y)>ry+18||Math.abs(x-xx)>20)line({x,y},{x:xx,y:yy},colour+'aa',1)
      let button=headings[headingCount++]
      if(!button){
        button=document.createElement('button')
        button.className='starGroup'
        layer.after(button)
        headings.push(button)
      }
      button.hidden=false
      button.style.cssText='left:'+xx+'px;top:'+yy+'px;width:'+w+'px;height:'+h+'px;color:'+colour+';border-color:'+colour+'99'
      if(first)button.style.cssText+=';white-space:pre;font-size:12px;line-height:12px;border-radius:9px;padding:0 2px'
      button.title=group.key||group.name
      button.textContent=title
      button.setAttribute('aria-label','Zoom to '+(group.key||group.name)+' · '+points.length)
      button.onclick=()=>fly(group)
      occupied.push({x:xx,y:yy,w,h})
    }
    for(let i=headingCount;i<headings.length;i++)headings[i]!.hidden=true
    if(hub)for(const d of endpoints){
      const hot=d.id===trace
      const colour=palette.get(d.id)??'#ffd58a'
      line(hub,d,hot?'#fff3be':colour+(trace?'1e':dense?overview?'39':'57':'aa'),hot?2.4:dense?.85:1.25)
    }
    const ring=(d:Star,r:number,color:string,stroke:number)=>{
      pen.beginPath();pen.arc(d.x,d.y,r,0,Math.PI*2)
      pen.strokeStyle=color;pen.lineWidth=stroke;pen.stroke()
    }
    for(const d of endpoints)if(d.visible){
      if(active(d.id))ring(d,overview&&compact&&dense?(islands.length>8?2.4:3):dense?Math.min(8,3+zoom*1.1):8,palette.get(d.id)??'#ffdb90',dense?1:1.5)
    }
    if(hub?.visible){
      pen.shadowBlur=10;pen.shadowColor='#ffd189'
      ring(hub,13,'#ffda89',2);ring(hub,16,'#ffd78e70',1)
      pen.shadowBlur=0
    }
    const target=lookup.get(hover||pin)
    if(target?.visible&&target!==hub)ring(target,11,'#fff6da',2)
    const level=(d:Star)=>d===hub?6:d===target?5:active(d.id)?4:neighbours.has(d.id)?2:1
    const distance=(d:Star)=>(d.x-width/2)**2+(d.y-height/2)**2
    const ordered=dots.filter(d=>d.visible).sort((a,b)=>level(b)-level(a)||distance(a)-distance(b))
    const anchors=ordered.filter(d=>d===hub||active(d.id))
    const titles=new Map<string,number>()
    for(const d of anchors){
      const text=titleFor(d.name,1)
      titles.set(text,(titles.get(text)??0)+1)
    }
    const extra=density==='Minimal'||focus?0:density==='Detailed'?16:density==='Balanced'?4:
      zoom<.85||compact&&accent?0:Math.min(8,Math.floor(width*height*zoom/125000))
    const budget=Math.max(4,Math.floor(width*height/(compact?17000:24500)*(density==='Detailed'?1.6:density==='Balanced'?.85:1)*Math.min(1.6,zoom)))
    let count=0,secondary=0
    for(const d of ordered){
      const main=d===hub,current=active(d.id),primary=main||current,n=neighbours.get(d.id)
      if(!primary&&d!==target&&(secondary>=extra||accent&&!n||zoom<.85))continue
      if(dense&&count>=budget)break
      if(!main&&d!==target&&overview&&dense)continue
      if(main&&islands.length&&!overview&&(d.y<16||d.y>height-16||d.x<16||d.x>width-16))continue
      if(count>=labels.length)break
      const obstacles=main&&overview?[]:(primary?anchors:ordered).filter(b=>b!==d&&Math.abs(b.y-d.y)<135).map(b=>({x:b.x,y:b.y,w:b===hub?30:dense?12:23,h:b===hub?30:dense?12:23}))
      const name=titleFor(d.name,zoom)
      const covered=blocked.some(b=>overlaps(b,{x:d.x,y:d.y,w:12,h:12}))
      const short=titleFor(d.name,1)
      const duplicate=(titles.get(short)??0)>1
      const parts=d.name.split(' · ')
      const edition=duplicate&&parts[0]===short&&parts[1]?short+' · '+parts[1].split(/[ –-]/)[0]:name
      const code=/^[A-Z]+\d+$/.test(parts[0]!)?parts[0]:undefined
      const concise=code&&parts[2]?code+' · '+parts[2].split(' ')[0]:short.split(' · ')[0]!
      const address=duplicate&&/ \d+:\d+/.test(short)&&parts[1]?short+' · '+parts[1].split(/[ –-]/)[0]:''
      const choices=main?[d.name,titleFor(d.name,1)]:current&&(density==='Minimal'||zoom<.85||width<350&&!elRings&&anchors.length>=7&&zoom<1.15)?[]:address?[address,address.replace(/^(\S{2})[a-z]+ /,'$1 ')]:[edition,name,short,...(current?[concise]:[])]
      if(n&&current&&(!dense||!choices.length||d===target))choices.push('')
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
        if(w>max&&!main&&!(title===concise&&zoom>=2||title===short&&zoom>=3))continue
        if(w>max&&main&&title!==choices.at(-1))continue
        const box=placeLabel(d,Math.min(w,max),main?28:24,width,height,occupied,obstacles,primary,badge,main,islands.length&&!main?leaders:undefined)
          ?? (main && width<360 ? placeLabel(d,Math.min(w,max),28,width,height,occupied,[],true,false,true):undefined)
        if(!box)continue
        const {x,y}=box
        if(covered&&current){
          const length=Math.hypot(x-d.x,y-d.y)
          ring({ ...d,x:x+15*(d.x-x)/length,y:y+15*(d.y-y)/length },3,'#ffdf9b',1.5)
        }
        if(!badge)leaders.push({start:d,end:box})
        if(Math.abs(d.x-x)>2||Math.abs(d.y-y)>32||islands.length&&!badge){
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
        if(current&&palette.has(d.id))label.style.color=badge?'#111728':palette.get(d.id)!
        if(!primary&&d.colour)label.style.color=d.colour
        occupied.push(box);count++
        if(!primary)secondary++
        break
      }
    }
    // A distant endpoint stays on its own ray. The arrow flies there without
    // changing the passage. Avoid the camera, preview and all visible captions.
    if(hub?.visible)for(const d of endpoints){
      if(d.visible||!active(d.id)||count>=labels.length||endpoints.length>8&&d.id!==trace)continue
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
