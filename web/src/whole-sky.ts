import {galaxy,type Cluster} from './galaxy'
import {beacon,night} from './galaxy-light'
import {verseThreads,type Thread} from './verse-threads'
import type {Network} from './network'
import {credits} from './network-panel'
import {density} from './density'
import {navigation} from './sky-navigation'
import {preview,excerpt} from './sky-preview'
import type {Scripture} from './scripture'
import type {Place} from './reader'
import {reference} from './places'
import {starTaps} from './cosmos'
import {addresses,nearest,overview,project,synthetic} from './verse-field'

const el=(id:string)=>document.getElementById(id)!
const select=(id:string)=>el(id) as HTMLSelectElement
const fmt=(n:number)=>n.toLocaleString('en-GB')

// Draw directly into a reusable pixel buffer. Even a browser with no WebGL
// gets all points, with the same projected coordinates used for selection.
function painter(canvas:HTMLCanvasElement) {
  const ctx=canvas.getContext('2d')
  if (!ctx) return
  // Scatter light from the projected verses on a reduced canvas. The glow
  // follows the current camera and never contributes extra pickable stars.
  const haze=document.createElement('canvas')
  const soft=haze.getContext('2d')
  let image:ImageData|undefined
  return (xy:Float32Array,ratio:number,zoom:number,group?:number[],colours?:Uint8Array)=>{
    const {width,height}=canvas
    if (!image || image.width!==width || image.height!==height) image=ctx.createImageData(width,height)
    const pixels=image.data
    const selected=group?new Set(group):undefined
    pixels.fill(0)
    const stride=width*4
    const spread=zoom>=12?2:1
    for (let j=0;j<xy.length;j+=2) {
      const x=Math.round(xy[j]!*ratio),y=Math.round(xy[j+1]!*ratio)
      if (x<spread || y<spread || x>=width-spread || y>=height-spread) continue
      const i=y*stride+4*x,id=j/2,k=3*id
      const dim=selected&&!selected.has(id)
      const light=(id*73%173)/173
      const intensity=dim?26:zoom>8?185:Math.min(247,(22+157*light**4)*Math.min(1.85,.82*ratio+.14*zoom))
      const red=colours?.[k]??154,green=colours?.[k+1]??198,blue=colours?.[k+2]??255
      const white=light>.94||zoom>10?48:0
      pixels[i]=red+white;pixels[i+1]=green+white;pixels[i+2]=blue+white
      pixels[i+3]=pixels[i+3]!+intensity
      if(dim||light<.68&&zoom<5&&ratio<1.5)continue
      for(let l=1;l<=spread;l++)for(let axis=0;axis<2;axis++)for(let sign=-1;sign<=1;sign+=2){
        const p=i+l*sign*(axis?stride:4)
        if(!pixels[p+3]){pixels[p]=red;pixels[p+1]=green;pixels[p+2]=blue}
        pixels[p+3]=pixels[p+3]!+intensity*(zoom>=8?.36:.14)/l
      }
    }
    ctx.putImageData(image,0,0)
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.globalCompositeOperation='lighter'
    if(soft&&!group&&zoom<5){
      const w=Math.ceil(width/6),h=Math.ceil(height/6)
      if(haze.width!==w||haze.height!==h){haze.width=w;haze.height=h}
      soft.clearRect(0,0,w,h)
      soft.filter='blur('+ratio+'px)'
      soft.drawImage(canvas,0,0,w,h)
      ctx.save()
      ctx.globalAlpha=Math.min(.71,(5-zoom)*.29)
      ctx.drawImage(haze,0,0,width/ratio,height/ratio)
      ctx.restore()
    }
    const step=zoom>14?3:zoom>5?27:zoom>2?89:321
    for(let i=0;i<xy.length/2;i+=step){
      const x=xy[2*i]!,y=xy[2*i+1]!
      if(x<0||x>width/ratio||y<0||y>height/ratio||selected&&!selected.has(i))continue
      beacon(ctx,x,y,(zoom>14?5:3)+i%4,'#a6c4ff')
    }
    ctx.globalCompositeOperation='source-over'
    return ctx
  }
}

export function wholeSky(scripture:Scripture,open:(p:Place)=>void,inspectStar:(p:Place)=>void,net:Network|undefined, current:()=>Place|undefined,
  changed:(p:Place,links:boolean)=>void,endPreview:()=>void) {
  const host=el('atlas'),canvas=el('verseCanvas') as HTMLCanvasElement
  const edition=select('fieldEdition'),book=select('fieldBook'),chapter=select('fieldChapter'),verse=select('fieldVerse')
  const message=el('fieldMessage'),mark=el('fieldMark'),test=el('runFieldTest'),report=el('fieldReport')
  const toggle=el('allVerses'),start=el('freeSky'),rings=el('rings')
  const paint=painter(canvas),taps=starTaps()
  if(!paint)el('verseStage').hidden=el('fieldFocus').hidden=true
  const stage=el('verseStage'),background=night(stage)
  const region=select('fieldRegion'),toggleLinks=el('threadsToggle'),threadPanel=el('fieldThreads')
  const linkList=el('threadList'),linkState=el('threadState')
  if(net)credits(el('threadCredits'),net)
  let sky:ReturnType<typeof galaxy>,resolveLinks:ReturnType<typeof verseThreads>
  let links:Thread[]=[],pending:AbortController|undefined,showLinks=false

  let index=-1,data:ReturnType<typeof addresses>,xyz:Float32Array,xy:Float32Array
  let chosen=0,width=0,height=0,ratio=1
  let request:AbortController|undefined,testing=false,animation=0,timer=0
  const active=()=>host.classList.contains('whole')
  const place=()=>data.places[chosen]!
  // A range has one leading star. Keep the entire address until a different star is selected.
  let range:Place|undefined
  const selection=()=>range??place()
  const label=()=>reference(scripture.editions,selection())
  const names=Array.from({length:42},()=>{
    const name=document.createElement('button')
    name.className='fieldName'
    name.hidden=true
    stage.append(name)
    return name
  })
  function bounds(ids:number[]){
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
    for(const i of ids){
      const x=xy[i*2]!,y=xy[i*2+1]!
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
    }
    return {x:(left+right)/2,y:(top+bottom)/2,w:right-left,h:bottom-top}
  }
  const scopes=new Map<string,Cluster>()
  function enter(group:Cluster,level:number){
    taps.reset()
    const id=group.ids[0]!
    const b=bounds(group.ids)
    const z=Math.min(200,Math.max(1,nav.view.zoom*Math.min(width*.86/(b.w||1),height*.78/(b.h||1))))
    const token=level+':'+id+':'+z
    scopes.set(token,group)
    nav.centre(token,b.x,b.y,z)
    showLinks=false
    choose(id,false,false)
  }
  region.onchange=()=>{
    const item=sky.regions[+region.value]
    if(region.value&&item)enter(item,2)
    else nav.reset()
    region.value=''
  }
  function illuminate(ctx:CanvasRenderingContext2D,x:number,y:number){
    if(!showLinks||nav.view.focus)return
    ctx.save()
    const visible=links.filter(l=>xy[2*l.index]!>=0&&xy[2*l.index]!<=width&&xy[2*l.index+1]!>=0&&xy[2*l.index+1]!<=height)
    const origin=x>=0&&x<=width&&y>=0&&y<=height
    ctx.lineWidth=1
    ctx.strokeStyle='rgba(255,211,130,'+Math.max(.12,Math.min(.68,3/Math.sqrt(links.length)))+')'
    for(const l of links){
      const a=xy[2*l.index]!,b=xy[2*l.index+1]!
      if(!origin&&(a<0||a>width||b<0||b>height))continue
      const bend=Math.min(.13,56/Math.max(1,Math.hypot(x-a,y-b)))
      ctx.beginPath();ctx.moveTo(x,y)
      ctx.quadraticCurveTo((x+a)/2+(b-y)*bend,(y+b)/2+(x-a)*bend,a,b)
      ctx.stroke()
    }
    ctx.strokeStyle='#ffdc8e'
    for(const l of visible){
      const a=xy[2*l.index]!,b=xy[2*l.index+1]!
      ctx.beginPath();ctx.arc(a,b,links.length>30?3:5,0,Math.PI*2);ctx.stroke()
      ctx.fillStyle='#fff1bf';ctx.fillRect(a-1,b-1,2,2)
    }
    ctx.restore()
  }
  function threads(){
    pending?.abort();pending=undefined;links=[]
    if(active())changed(selection(),showLinks)
    toggleLinks.setAttribute('aria-pressed',String(showLinks))
    toggleLinks.textContent=showLinks?'Hide threads':'Show threads'
    threadPanel.hidden=!showLinks
    linkList.replaceChildren()
    if(!showLinks)return
    const {signal}=pending=new AbortController()
    linkState.textContent='Checking references…'
    void resolveLinks(chosen,signal).then(result=>{
      if(signal.aborted)return
      pending=undefined
      links=result.links
      const count=links.length
      linkState.textContent=(count?fmt(count)+' linked '+(count===1?'verse':'verses')+' · Select to follow':
        result.failed?'Reference check incomplete':result.supported?'No matching cross-references':'Outside OpenBible coverage')+(result.failed?' · OpenBible unavailable':'')
      if(range && (range.end!==undefined||range.verse===null))
        linkState.textContent+=' · Links for '+reference(scripture.editions,place())
      if(result.failed){
        const retry=document.createElement('button')
        retry.textContent='Retry';retry.onclick=threads;linkList.append(retry)
      }
      for(const l of links){
        const button=document.createElement('button')
        const direction=l.out&&l.into?'↔':l.out?'→':'←'
        button.textContent=direction+' '+l.label
        const note=document.createElement('small')
        note.textContent=[...l.source].join(' + ')
        button.append(note)
        button.setAttribute('aria-label',(l.out&&l.into?'Both directions':l.out?'To':'From')+' '+l.label+', '+note.textContent)
        button.onclick=()=>{
          flyTo(l.index,32)
          choose(l.index)
          el('fieldDock').scrollTop=0
          canvas.focus({preventScroll:true})
        }
        linkList.append(button)
      }
      linkList.scrollTop=0
      draw()
    }).catch(()=>{
      if(signal.aborted)return
      pending=undefined
      linkState.textContent='Reference check failed. Hide and reopen threads to retry.'
    })
  }
  toggleLinks.onclick=()=>{showLinks=!showLinks;threads();draw()}

  function labels(ctx:CanvasRenderingContext2D,x:number,y:number){
    const {zoom,focus}=nav.view,compact=width<520
    const {pin}=nav.view
    const level=Number(pin.split(':')[0])
    const scope=Number(pin.split(':')[2])===zoom?scopes.get(pin):undefined
    const overview=!scope&&zoom<1.8&&!focus
    const books=scope?level===2:!overview&&zoom<5&&!focus
    const chapters=scope?level===5:!books&&!overview&&zoom<14&&!focus
    const screen=canvas.getBoundingClientRect()
    const occupied=[mark,el('verseNav'),el('fieldCamera'),el('versePreview')].filter(e=>!e.hidden).map(e=>{
      const b=e.getBoundingClientRect()
      return {x:b.left-screen.left+b.width/2,y:b.top-screen.top+b.height/2,w:b.width,h:b.height}
    })
    let used=0
    const limit=density==='Minimal'?0:overview?names.length:Math.max(5,Math.min(names.length,Math.round(width*height/(density==='Detailed'?9500:density==='Balanced'?23000:15600))))
    const associated:{x:number,y:number}[]=[]
    const candidates:{x:number,y:number,title:string,colour:string,id:number,group?:Cluster,priority:number,offset:number}[]=[]
    if(overview||books||chapters){
      const source=overview?sky.regions:books?sky.volumes:sky.chapters
      for(const group of source){
        const id=group.ids[0]
        if(id===undefined||scope&&!scope.ids.includes(id))continue
        const b=bounds(group.ids)
        if(b.x+b.w/2<0||b.y+b.h/2<0||b.x-b.w/2>width||b.y-b.h/2>height)continue
        const title=chapters?reference(scripture.editions,{...data.places[id]!,verse:null}):group.name
        candidates.push({x:xy[group.anchor*2]!,y:xy[group.anchor*2+1]!,title,colour:group.colour,id,group,priority:group.ids.length+(group.ids.includes(chosen)?100000:0),offset:b.h*.41+9})
      }
    }else{
      const linked=new Set(links.map(l=>l.index))
      for(let i=0;i<xy.length/2;i++){
        const a=xy[2*i]!,b=xy[2*i+1]!
        if(i===chosen||a<0||a>width||b<0||b>height)continue
        const p=data.places[i]!
        if(scope&&!scope.ids.includes(i))continue
        if(focus&&(p.book!==place().book||p.chapter!==place().chapter))continue
        candidates.push({x:a,y:b,title:reference(scripture.editions,p),colour:linked.has(i)?'#ffe49f':'#e3edff',id:i,
          priority:(linked.has(i)?10000:0)-Math.hypot(a-width/2,b-height/2),offset:21})
      }
    }
    // Prefer open sky for overview labels. A coarse density map avoids
    // testing every label candidate against tens of thousands of verses.
    const cell=12,columns=Math.ceil(width/cell),rows=Math.ceil(height/cell)
    const counts=overview?new Uint32Array(columns*rows):undefined
    if(counts)for(let i=0;i<xy.length;i+=2){
      const u=Math.floor(xy[i]!/cell),v=Math.floor(xy[i+1]!/cell)
      if(u>=0&&u<columns&&v>=0&&v<rows)counts[u+v*columns]!++
    }
    candidates.sort((a,b)=>overview?b.id-a.id:b.priority-a.priority)
    for(const c of candidates){
      if(used>=limit||(!c.group&&used>=(compact?9:17)&&density!=='Detailed'))break
      const size=overview?(compact?15:19):(compact?14:16)
      ctx.font=size+'px Georgia,serif'
      const w=Math.ceil(ctx.measureText(c.title).width)+16,h=overview?(compact?25:32):26
      const a=Math.max(w/2+4,Math.min(width-w/2-4,c.x))
      if(w>width-8||Math.abs(a-c.x)>(c.group?w*.8:30))continue
      const dy=Math.min(overview?height*.13:40,c.offset)
      const offsets=overview&&compact?[-dy,dy,-26,26,-30,30,-34,34,-39,39,-44,44,-50,50,-56,56,-66,66,-76,76,0]:
        c.group?[-dy,dy,-dy-24,dy+24,-26,26,0,-72,72,-40,40,-55,55,-92,92,-110,110]:[dy,-dy,31,-31]
      const options=offsets.flatMap(dy=>(overview?[0,-18,18,-36,36,-54,54,-70,70,-92,92,-116,116]:[0]).map(dx=>({x:a+dx,y:c.y+dy,w,h})))
      if(!c.group&&occupied.some(b=>Math.abs(c.x-b.x)<b.w/2+8&&Math.abs(c.y-b.y)<b.h/2+8))continue
      const available=options.filter(p=>p.x>=w/2+3&&p.x<=width-w/2-3&&p.y>=h/2+3&&p.y<=height-h/2-3&&
        !occupied.some(b=>Math.abs(p.x-b.x)<(w+b.w)/2+4&&Math.abs(p.y-b.y)<(h+b.h)/2+4)&&
        !associated.some(b=>Math.abs(p.x-b.x)<w/2+7&&Math.abs(p.y-b.y)<h/2+7)&&
        (mark.hidden||Math.abs(p.x-x)>w/2+10||Math.abs(p.y-y)>h/2+10))
      if(overview){
        const cost=(p:{x:number,y:number})=>{
          const dx=p.x-c.x,dy=p.y-c.y
          const length=Math.hypot(dx,dy)
          let score=length*.7+Math.abs(dx)*.2
          const inner=Math.min(width,height)*.17
          const gap=Math.hypot(Math.max(0,Math.abs(p.x-width/2)-w/2),Math.max(0,Math.abs(p.y-height/2)-h/2))
          score+=Math.max(0,inner-gap)*3
          if(compact)score+=Math.max(0,length-Math.max(32,c.offset+6))*7
          if(counts){
            const left=Math.floor((p.x-w/2)/cell),right=Math.floor((p.x+w/2)/cell)
            const top=Math.floor((p.y-h/2)/cell),bottom=Math.floor((p.y+h/2)/cell)
            for(let v=top;v<=bottom;v++)for(let u=left;u<=right;u++){
              score+=Math.min(12,counts[v*columns+u]!*.36)
            }
          }
          for(const b of candidates){
            const gap=Math.hypot(Math.max(0,Math.abs(p.x-b.x)-w/2),Math.max(0,Math.abs(p.y-b.y)-h/2))
            score+=Math.max(0,Math.min(compact?44:74,b.offset)-gap)*(b===c?2:3)
            if(gap<10)score+=250+(10-gap)*10
            if(b!==c&&Math.abs(b.x-c.x)<17&&Math.abs(b.y-c.y)<Math.abs(dy)&&dy*(b.y-c.y)>0)score+=100
          }
          return score
        }
        let best=Infinity
        for(const p of available){
          const score=cost(p)
          if(score<best){best=score;available[0]=p}
        }
      }
      const box=available[0]
      if(!box)continue
      occupied.push(box)
      if(!c.group){
        associated.push(c)
        ctx.strokeStyle=c.colour
        ctx.beginPath();ctx.arc(c.x,c.y,6,0,2*Math.PI);ctx.stroke()
      }
      if(Math.hypot(box.x-c.x,box.y-c.y)>h/2){
        ctx.strokeStyle=c.colour+'b0';ctx.lineWidth=1
        ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(box.x,box.y);ctx.stroke()
      }
      const node=names[used++]!
      node.hidden=false
      node.classList.toggle('regionName',overview)
      node.style.cssText='left:'+box.x+'px;top:'+box.y+'px;width:'+w+'px;height:'+h+'px;color:'+c.colour+';font-size:'+size+'px'
      node.textContent=c.title
      node.dataset.index=String(c.id)
      node.onclick=e=>{
        if(c.group)enter(c.group,overview?2:books?5:16)
        else nav.pick(String(c.id),e)
      }
    }
    for(let i=used;i<names.length;i++)names[i]!.hidden=true
    const hint=overview?'Choose a region':books?'Choose a book':chapters?'Choose a chapter':'Choose a verse'
    const location=scope?(level===16?reference(scripture.editions,{...data.places[scope.ids[0]!]!,verse:null}):scope.name):''
    const text=(location?location+' · ':'')+hint+' · '+Number(zoom.toFixed(1))+'× · '+(focus?'Chapter focus':showLinks?(pending?'Checking…':links.length+' linked'):compact?'Zoom / pan':'Pinch or scroll to zoom')
    if(message.textContent!==text)message.textContent=text
  }
  const service=document.createElement('section')
  service.id='dailyStars'
  service.hidden=true
  el('versePanel').prepend(service)
  let openings:number[]=[]
  function setOpenings(places:Place[]) {
    openings=[]
    service.replaceChildren()
    service.hidden=!places.length
    if(!places.length)return
    const caption=document.createElement('p')
    caption.textContent='Reading order · passage openings'
    const back=document.createElement('button')
    back.textContent='← Today'
    back.onclick=()=>el('todayReadings').click()
    service.append(back,caption)
    for(const p of places){
      const id=data.groups[p.book]?.[p.chapter]?.find(n=>data.places[n]!.verse===p.verse)
      if(id===undefined)continue
      openings.push(id)
      const jump=document.createElement('button')
      jump.textContent=openings.length+' · '+reference(scripture.editions,p)
      jump.style.cssText='min-height:44px;max-width:100%;white-space:normal;margin:2px'
      jump.onclick=()=>{choose(id,false,false);status();flyTo(id,32)}
      service.append(jump)
    }
    const overview=document.createElement('button')
    overview.textContent='Show all readings'
    overview.onclick=()=>{nav.restore();draw()}
    service.append(overview)
  }
  function traceReadings(ctx:CanvasRenderingContext2D){
    if(!openings.length)return
    ctx.save()
    ctx.beginPath()
    ctx.strokeStyle='#ffd991'
    ctx.setLineDash([4,5])
    for(const n of openings)ctx.lineTo(xy[2*n]!,xy[2*n+1]!)
    ctx.stroke()
    ctx.setLineDash([])
    for(const n of openings){
      const x=xy[2*n]!,y=xy[2*n+1]!
      ctx.beginPath()
      ctx.arc(x,y,8,0,Math.PI*2)
      ctx.fillStyle='#fff4b3'
      ctx.fill()
      ctx.strokeStyle='#462e08'
      ctx.stroke()
    }
    ctx.restore()
  }
  function draw() {
    if (!xyz || chosen<0 || index<0 || !active() || !width || !height || testing || !paint) return
    const view=nav.view
    project(xyz,xy,{...view,anchor:-1},width,height)
    const scope=Number(view.pin.split(':')[2])===view.zoom?scopes.get(view.pin):undefined
    const highlight=view.focus?data.groups[place().book]![place().chapter]:scope?.ids
    const ctx=paint(xy,ratio,view.zoom,highlight,sky.colours)
    ctx.globalCompositeOperation='lighter'
    if(!highlight&&view.zoom<5){
      const centerX=width/2+view.x,centerY=height/2+view.y
      const r=Math.min(width,height)*.145*view.zoom
      const light=ctx.createRadialGradient(centerX,centerY,0,centerX,centerY,r)
      light.addColorStop(0,'#fff2bbdc')
      light.addColorStop(.26,'#ffbc6385')
      light.addColorStop(1,'#de813200')
      ctx.fillStyle=light;ctx.fillRect(centerX-r,centerY-r,2*r,2*r)
    }
    ctx.globalCompositeOperation='source-over'
    traceReadings(ctx)
    illuminate(ctx,xy[2*chosen]!,xy[2*chosen+1]!)
    const target=view.pin===String(chosen)&&Math.abs(xy[2*chosen]!-width/2)<40&&Math.abs(xy[2*chosen+1]!-height/2)<40?chosen:-1
    if(view.zoom>=28&&target>=0&&!view.focus)card(String(target),reference(scripture.editions,data.places[target]!))
    else card()
    const x=xy[2*chosen]!,y=xy[2*chosen+1]!
    mark.hidden=x<0 || y<0 || x>width || y>height
    mark.classList.toggle('compactMark',!showLinks&&view.zoom<1.8)
    mark.style.left=x+'px'
    mark.style.top=y+'px'
    mark.classList.toggle('above',y>height-42)
    mark.style.setProperty('--shift',Math.max(0,Math.min(width/2,84)-x)-Math.max(0,x-width+Math.min(width/2,84))+'px')
    labels(ctx,x,y)
  }
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    if(width&&height&&(w!==width||h!==height)){
      const k=Math.min(w,h)/Math.min(width,height)
      nav.rescale(k,k)
    }
    width=w
    height=h
    ratio=Math.min(2,devicePixelRatio,Math.sqrt(1400000/(width*height)))
    background(width,height,ratio)
    canvas.width=Math.round(width*ratio)
    canvas.height=Math.round(height*ratio)
    if (testing) stopTest('Size changed. Run again.')
    draw()
  }
  new ResizeObserver(resize).observe(canvas)
  function status() {
    if(!paint)message.textContent='Graphics unavailable. Choose a passage below.'
  }
  function choose(i:number,centre=false,link=true) {
    if(centre)flyTo(i,nav.view.zoom)
    const before=data.places[chosen]
    if(before&&i!==chosen)showLinks=link
    if(before && i!==chosen)range=undefined
    chosen=i
    const p=place(),b=scripture.editions[index]!.books[p.book]!
    if (!before || before.book!==p.book) {
      book.value=String(p.book)
      chapter.replaceChildren(...b.chapters.map((c,j)=>new Option(c.label,String(j))))
      for (const o of chapter.options) o.disabled=!data.groups[p.book]![+o.value]!.length
    }
    if (!before || before.book!==p.book || before.chapter!==p.chapter) {
      chapter.value=String(p.chapter)
      const lines=b.chapters[p.chapter]!.verses
      verse.replaceChildren(...data.groups[p.book]![p.chapter]!.map(j=>new Option(lines[data.places[j]!.verse]!.label,String(j))))
    }
    verse.value=String(chosen)
    threads()
    mark.textContent=el('fieldTitle').textContent=label()
    draw()
  }
  function flyTo(i:number,zoom:number,focus=false){
    nav.centre(String(i),xy[i*2]!,xy[i*2+1]!,zoom,focus)
  }
  function fit(){
    let zoom=100
    for(const i of data.groups[place().book]![place().chapter]!){
      zoom=Math.min(zoom,nav.view.zoom*Math.min(width*.36/Math.max(1,Math.abs(xy[2*i]!-xy[2*chosen]!)),
        height*.32/Math.max(1,Math.abs(xy[2*i+1]!-xy[2*chosen+1]!))))
    }
    flyTo(chosen,zoom,true)
  }
  function navigate(i:number){taps.reset();choose(i,nav.view.zoom>1);status()}
  book.onchange=()=>navigate(data.groups[+book.value]!.find(c=>c.length)![0]!)
  chapter.onchange=()=>navigate(data.groups[+book.value]![+chapter.value]![0]!)
  verse.onchange=()=>navigate(+verse.value)
  el('fieldIn').onclick=()=>{
    const v=nav.view
    const onScreen=xy[chosen*2]!>=0&&xy[chosen*2]!<=width&&xy[chosen*2+1]!>=0&&xy[chosen*2+1]!<=height
    const i=onScreen?chosen:nearest(xy,width/2,height/2,Math.max(width,height))
    if(i>=0)nav.centre('',xy[i*2]!,xy[i*2+1]!,Math.min(200,v.zoom*2),v.focus)
    else nav.zoom(2)
  }
  el('fieldOut').onclick=()=>nav.view.zoom<=2&&nav.view.zoom>1?nav.reset():nav.zoom(.5)
  el('fieldReset').onclick=()=>nav.reset()
  el('fieldFocus').onclick=fit
  function read() { taps.reset();stopTest();open(selection()) }
  el('fieldRead').onclick=read

  const card=preview(el('versePreview') as HTMLButtonElement,(id,signal)=>excerpt(scripture,'',signal,data.places[+id]),id=>pickStar(id,false))
  // Browser Back after committing a preview can reuse the camera Back
  // entry, preserving the chapter zoom as well as the original range.
  let previewReturn:{url:string,undo:()=>boolean}|undefined
  function restorePreview(){
    if(!active()||location.href!==previewReturn?.url)return false
    const restored=previewReturn.undo()
    previewReturn=undefined
    return restored
  }
  function pickStar(id:string,double:boolean){
    if(!id)return
    const i=Number(id)
    taps.pick(id,double,()=>inspectStar(i===chosen?selection():data.places[i]!),()=>{
      const preview=el('workspace').classList.contains('docked')
      endPreview()
      flyTo(i,Math.max(32,nav.view.zoom))
      if(preview)previewReturn={url:location.href,undo:nav.bookmark()}
      showLinks=true
      choose(i)
    })
  }
  window.addEventListener('sky-density',draw)
  const nav=navigation(canvas,el('verseNav'),{limit:200,draw,focus:fit,
    remember:()=>{
      const id=chosen,visible=showLinks,prior=range
      return ()=>{
        taps.reset()
        if(id!==chosen||visible!==showLinks||range!==prior){
          range=prior
          chosen=-1
          showLinks=visible
          choose(id,false,visible)
        }
      }
    },enabled:()=>!!xyz&&index>=0&&!testing,
    hit:e=>{
      for(const node of [mark]){
        if(node.hidden)continue
        const r=node.getBoundingClientRect()
        if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)
          return node===mark?String(chosen):node.dataset.index!
      }
      if(Math.hypot(xy[chosen*2]!-e.offsetX,xy[chosen*2+1]!-e.offsetY)<9)return String(chosen)
      const hit=nearest(xy,e.offsetX,e.offsetY,e.pointerType==='touch'?18:11)
      return hit<0?'':String(hit)
    },
    fly:id=>pickStar(id,true),
    tap:id=>pickStar(id,false)
  })
  canvas.onkeydown=e=>{
    if(!xyz||testing||e.shiftKey)return
    if(e.key==='Enter')read()
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')navigate(Math.max(0,Math.min(data.places.length-1,chosen+(e.key==='ArrowLeft'?-1:1))))
    else return
    e.preventDefault()
  }

  function stopTest(reason='') {
    if (!testing) return
    testing=false
    cancelAnimationFrame(animation)
    clearTimeout(timer)
    el('verseNav').inert=el('fieldCamera').inert=false
    el('versePanel').removeAttribute('inert')
    test.textContent='Test performance'
    el('testStatus').textContent=reason
    status()
    draw()
  }
  function benchmark() {
    if (!paint || !xyz || !width || !height) return
    if (testing) return stopTest('Stopped')
    testing=true
    taps.reset()
    card()
    nav.stop();nav.cancelTap()
    el('versePanel').inert=true
    el('verseNav').inert=el('fieldCamera').inert=true
    test.textContent='Stop test'
    mark.hidden=true
    for(const name of names) name.hidden=true
    report.replaceChildren()
    const info=document.createElement('p')
    info.textContent='Canvas 2D · '+canvas.width+' × '+canvas.height+' pixels · draw + pick time, median / 95th percentile. FPS includes browser scheduling.'
    report.append(info)
    const queue=[1000,5000,10000,35000,100000,0]
    function run() {
      const n=queue.shift()
      if (n===undefined) return stopTest('Complete · results stay on this device')
      const points=n?synthetic(n):xyz
      const screen=new Float32Array(points.length/3*2)
      const title=n?fmt(n):'Bible · '+fmt(points.length/3)
      message.textContent=el('testStatus').textContent='Testing '+title+' stars…'
      const camera=overview(),times:number[]=[],work:number[]=[]
      let last=0,frames=0
      function renderFrame() {
        const startTime=performance.now()
        camera.yaw+=.012
        camera.pitch+=.004
        project(points,screen,camera,width,height)
        paint!(screen,ratio,1)
        nearest(screen,width/2,height/2,18)
        if (++frames>10) work.push(performance.now()-startTime)
      }
      function finish() {
        clearTimeout(timer)
        work.sort((a,b)=>a-b)
        const row=document.createElement('div')
        const rate=times.length===60?(60000/times.reduce((a,b)=>a+b,0)).toFixed(1)+' fps':'frame rate unavailable'
        row.textContent=title+' · '+rate+' · '+((work[29]!+work[30]!)/2).toFixed(2)+' / '+work[56]!.toFixed(2)+' ms'
        report.append(row)
        run()
      }
      function interrupted() {
        if (!testing) return true
        if (!document.hidden && active() && el('workspace').hidden && el('welcome').hidden) return false
        stopTest('Interrupted. Run again.')
        return true
      }
      function tick(now:number) {
        if (interrupted()) return
        if (frames>10) times.push(now-last)
        if (times.length===60) return finish()
        last=now
        renderFrame()
        animation=requestAnimationFrame(tick)
      }
      // Headless and power-saving browsers can pause presentation. Finish
      // measuring CPU work in short batches without inventing a refresh rate.
      function drain() {
        if (interrupted()) return
        cancelAnimationFrame(animation)
        const until=performance.now()+12
        while(frames<70 && performance.now()<until) renderFrame()
        if (frames===70) return finish()
        timer=window.setTimeout(drain,0)
      }
      animation=requestAnimationFrame(tick)
      timer=window.setTimeout(drain,3000)
    }
    run()
  }
  test.onclick=benchmark
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTest('Interrupted. Run again.')})

  function exit() {
    previewReturn=undefined
    if (!active()) return
    taps.reset()
    stopTest()
    pending?.abort()
    request?.abort()
    host.classList.remove('whole')
    toggle.setAttribute('aria-pressed','false')
    const concentric=host.classList.contains('empyrean')
    start.setAttribute('aria-pressed',String(!concentric))
    rings.setAttribute('aria-pressed',String(concentric))
    taps.reset()
    nav.stop();nav.cancelTap()
  }
  async function show(i:number,target?:Place,links=false,appointments:Place[]=[]) {
    previewReturn=undefined
    stopTest()
    pending?.abort()
    request?.abort()
    const controller=request=new AbortController()
    host.classList.add('whole')
    toggle.setAttribute('aria-pressed','true')
    start.setAttribute('aria-pressed','false')
    rings.setAttribute('aria-pressed','false')
    edition.value=String(i)
    el('fieldError').hidden=true
    const panel=el('versePanel')
    panel.hidden=true
    test.hidden=canvas.hidden=mark.hidden=true
    message.textContent='Verifying verse addresses…'
    try {
      await scripture.index(i,controller.signal)
      if (controller.signal.aborted) return
      if (index!==i) {
        const books=scripture.editions[i]!.books
        data=addresses(books,i)
        if (!data.places.length) throw Error('No text')
        scopes.clear()
        sky=galaxy(books,data.groups,data.places)
        xyz=sky.xyz
        resolveLinks=verseThreads(scripture,data.places,i,net)
        showLinks=false
        region.replaceChildren(new Option('Whole Scripture',''),...sky.regions.map((g,j)=>new Option(g.name,String(j))))
        xy=new Float32Array(data.places.length*2)
        book.replaceChildren(...books.map((b,j)=>new Option(b.name,String(j))))
        for (const o of book.options) o.disabled=!data.groups[+o.value]!.some(c=>c.length)
        index=i
        chosen=-1
        nav.restore()
        report.replaceChildren()
        el('testStatus').textContent=''
        el('fieldCount').textContent=fmt(data.places.length)+' stars · '+books.length+' books'
      }
      panel.hidden=false
      test.hidden=canvas.hidden=!paint
      taps.reset()
      const group=target && data.groups[target.book]?.[target.chapter]
      const id=target && group?.find(j=>target.verse===null||data.places[j]!.verse===target.verse)
      if(target && id===undefined){
        panel.hidden=true
        message.textContent='No star for this passage. Publisher notes have no star. Use Bible to return to the text.'
        return
      }
      if(target && id!==undefined){
        chosen=-1
        range=target
        showLinks=links
        nav.restore()
      }else range=undefined
      setOpenings(appointments)
      if(openings.length)nav.restore()
      choose(openings[0]??id??Math.max(0,chosen))
      status()
      resize()
      if(id!==undefined && paint && width && height) flyTo(id,32)
    } catch {
      if (controller.signal.aborted) return
      index=-1
      message.textContent='Could not verify this edition. Check your connection.'
      el('fieldError').hidden=false
    }
  }
  edition.replaceChildren(...scripture.listings.map((s,i)=>new Option(s.title,String(i))))
  edition.onchange=el('fieldError').onclick=()=>void show(+edition.value)
  start.addEventListener('click',exit)
  rings.addEventListener('click',exit)
  toggle.hidden=false
  toggle.onclick=()=>{
    if(active())return
    const p=current()
    void show(p?.edition??Math.max(0,index),p)
  }
  return {active,exit,show,restorePreview,selection:()=>active()&&!el('versePanel').hidden?selection():undefined,back:()=>{stopTest();status();canvas.focus({preventScroll:true});draw()}}
}
