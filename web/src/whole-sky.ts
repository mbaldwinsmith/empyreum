import {density} from './density'
import {navigation} from './sky-navigation'
import {preview,excerpt} from './sky-preview'
import type {Scripture} from './scripture'
import type {Place} from './reader'
import {reference} from './places'
import {starTaps} from './cosmos'
import {addresses,nearest,overview,positions,project,synthetic} from './verse-field'

const el=(id:string)=>document.getElementById(id)!
const select=(id:string)=>el(id) as HTMLSelectElement
const fmt=(n:number)=>n.toLocaleString('en-GB')

// Draw directly into a reusable pixel buffer. Even a browser with no WebGL
// gets all points, with the same projected coordinates used for selection.
function painter(canvas:HTMLCanvasElement) {
  const ctx=canvas.getContext('2d')
  if (!ctx) return
  let image:ImageData|undefined
  return (xy:Float32Array,ratio:number,zoom:number,group?:number[])=>{
    const {width,height}=canvas
    if (!image || image.width!==width || image.height!==height) image=ctx.createImageData(width,height)
    const pixels=image.data
    pixels.fill(0)
    const large=zoom>3, spread=large?2:1
    const stride=width*4
    for (let j=0;j<xy.length;j+=2) {
      const x=Math.round(xy[j]!*ratio),y=Math.round(xy[j+1]!*ratio)
      if (x<spread || y<spread || x>=width-spread || y>=height-spread) continue
      const i=y*stride+4*x
      const gold=j%14===0 || (j%900<300 && j%4===0)
      const dim=group&&(j/2<group[0]!||j/2>group.at(-1)!)
      const light=dim?28:large?255:65+((j*73)%172)
      pixels[i]=gold?255:129
      pixels[i+1]=gold?212:188
      pixels[i+2]=gold?140:255
      pixels[i+3]=pixels[i+3]!+light
      if(dim)continue
      if (ratio>1 || large || light>190) {
        for (let k=1;k<=spread;k++) {
          const glow=large?175/k:light*.19
          for (let step=-1;step<=1;step+=2) {
            let p=i+k*step*4
            pixels[p]=pixels[p]!+95;pixels[p+1]=pixels[p+1]!+150;pixels[p+2]=255;pixels[p+3]=pixels[p+3]!+glow
            p=i+k*step*stride
            pixels[p]=pixels[p]!+95;pixels[p+1]=pixels[p+1]!+150;pixels[p+2]=255;pixels[p+3]=pixels[p+3]!+glow
          }
        }
      }
    }
    ctx.putImageData(image,0,0)
  }
}

export function wholeSky(scripture:Scripture,open:(p:Place)=>void) {
  const host=el('atlas'),canvas=el('verseCanvas') as HTMLCanvasElement
  const edition=select('fieldEdition'),book=select('fieldBook'),chapter=select('fieldChapter'),verse=select('fieldVerse')
  const message=el('fieldMessage'),mark=el('fieldMark'),test=el('runFieldTest'),report=el('fieldReport')
  const toggle=el('allVerses'),start=el('freeSky'),rings=el('rings')
  const paint=painter(canvas),taps=starTaps()
  const names=Array.from({length:9},()=>{
    const name=document.createElement('span')
    name.className='fieldName'
    name.setAttribute('aria-hidden','true')
    name.hidden=true
    el('verseStage').append(name)
    return name
  })
  let centres:number[]=[]
  const mobile=matchMedia('(max-width:44rem), (pointer:coarse)')
  let index=-1,data:ReturnType<typeof addresses>,xyz:Float32Array,xy:Float32Array
  let chosen=0,width=0,height=0,ratio=1
  let request:AbortController|undefined,testing=false,animation=0,timer=0
  const active=()=>host.classList.contains('whole')
  const place=()=>data.places[chosen]!
  const label=()=>reference(scripture.editions,place())

  // Name a few widely spaced books without covering the selected address.
  function labels(x:number,y:number) {
    const view=nav.view
    const limit=density==='Minimal'?0:density==='Detailed'?names.length:Math.min(density==='Balanced'?5:names.length,Math.max(2,Math.floor(width*height/46000*Math.min(3,view.zoom))))
    const used=[[x,y+14]]
    if (view.zoom<=4) for (let i=0;i<centres.length && used.length<=limit;i++) {
      const j=centres.length-1-i
      const id=centres[j]!
      if (id<0 || j===place().book) continue
      const cx=xy[2*id]!,cy=xy[2*id+1]!+Math.min(width,height)*.047*view.zoom
      if (cx<60 || cx>width-60 || cy<15 || cy>height-36) continue
      if (used.some(([a,b])=>Math.hypot((a!-cx)*.7,b!-cy)<Math.min(width,height)*.21)) continue
      const name=names[used.length-1]!
      name.dataset.index=String(id)
      name.textContent=scripture.editions[index]!.books[j]!.name
      name.style.left=cx+'px'
      name.style.top=cy+'px'
      name.hidden=false
      used.push([cx,cy])
    }
    const titles=new Set<string>()
    if(view.zoom>4)for(let i=0;i<xy.length&&used.length<=limit;i+=2){
      const a=xy[i]!,b=xy[i+1]!+12
      if(a<80||a>width-80||b<18||b>height-62||i===chosen*2)continue
      if(used.some(([u,v])=>Math.abs(u!-a)<174&&Math.abs(v!-b)<34))continue
      const p=data.places[i/2]!
      if(view.focus&&(p.book!==place().book||p.chapter!==place().chapter))continue
      const name=names[used.length-1]!
      name.dataset.index=String(i/2)
      const title=reference(scripture.editions,view.zoom<14?{...p,verse:null}:p)
      if(titles.has(title))continue
      titles.add(title)
      name.textContent=title
      name.style.left=a+'px';name.style.top=b+'px';name.hidden=false
      used.push([a,b])
    }
    for(let i=used.length-1;i<names.length;i++) names[i]!.hidden=true
  }

  function draw() {
    if (!xyz || chosen<0 || index<0 || !active() || !width || !height || testing || !paint) return
    const view=nav.view
    project(xyz,xy,{...view,anchor:-1},width,height)
    paint(xy,ratio,view.zoom,view.focus?data.groups[place().book]![place().chapter]:undefined)
    const closest=nearest(xy,width/2,height/2,Math.min(width,height)*.42)
    const target=view.pin&&+view.pin===chosen&&Math.abs(xy[2*chosen]!-width/2)<40&&Math.abs(xy[2*chosen+1]!-height/2)<40?chosen:closest
    if(view.zoom>=28&&target>=0)card(String(target),reference(scripture.editions,data.places[target]!))
    else card()
    const x=xy[2*chosen]!,y=xy[2*chosen+1]!
    mark.hidden=x<0 || y<0 || x>width || y>height
    mark.style.left=x+'px'
    mark.style.top=y+'px'
    mark.classList.toggle('above',y>height-42)
    mark.style.setProperty('--shift',Math.max(0,Math.min(width/2,84)-x)-Math.max(0,x-width+Math.min(width/2,84))+'px')
    labels(x,y)
    // Respect the actual font, chapter marker, preview and camera controls.
    const reserved=[mark,el('verseNav'),el('fieldCamera'),el('versePreview')].filter(e=>!e.hidden).map(e=>e.getBoundingClientRect())
    const bounds=canvas.getBoundingClientRect()
    const boxes=names.filter(n=>!n.hidden).map(n=>[n,n.getBoundingClientRect()] as const)
    for(const [name,b] of boxes){
      if(b.left<bounds.left||b.right>bounds.right||b.bottom>bounds.bottom||
        reserved.some(a=>b.right+4>a.left&&b.left<a.right+4&&b.top<a.bottom+4&&b.bottom+4>a.top))name.hidden=true
      else reserved.push(b)
    }
  }
  function resize() {
    width=canvas.clientWidth
    height=canvas.clientHeight
    if (!width || !height) return
    ratio=Math.min(2,devicePixelRatio,Math.sqrt(1400000/(width*height)))
    canvas.width=Math.round(width*ratio)
    canvas.height=Math.round(height*ratio)
    if (testing) stopTest('Size changed. Run again.')
    draw()
  }
  new ResizeObserver(resize).observe(canvas)
  function status() {
    message.textContent=paint?'Double-tap or double-click to fly · Focus fits a chapter':'Graphics unavailable. Choose a passage below.'
  }
  function choose(i:number,centre=false) {
    const before=data.places[chosen]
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
    mark.textContent=el('fieldTitle').textContent=label()
    draw()
    if(centre)flyTo(chosen,nav.view.zoom)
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
  el('fieldIn').onclick=()=>nav.zoom(2)
  el('fieldOut').onclick=()=>nav.zoom(.5)
  el('fieldReset').onclick=()=>nav.reset()
  el('fieldFocus').onclick=fit
  function read() { taps.reset();stopTest();open(place()) }
  el('fieldRead').onclick=read

  const card=preview(el('versePreview') as HTMLButtonElement,(id,signal)=>excerpt(scripture,'',signal,data.places[+id]),id=>{choose(+id);read()})
  window.addEventListener('sky-density',draw)
  const nav=navigation(canvas,el('verseNav'),{limit:200,draw,focus:fit,enabled:()=>!!xyz&&index>=0&&!testing,
    hit:e=>{
      for(const node of [mark,...names]){
        if(node.hidden)continue
        const r=node.getBoundingClientRect()
        if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)
          return node===mark?String(chosen):node.dataset.index!
      }
      if(Math.hypot(xy[chosen*2]!-e.offsetX,xy[chosen*2+1]!-e.offsetY)<9)return String(chosen)
      const hit=nearest(xy,e.offsetX,e.offsetY,e.pointerType==='touch'?18:11)
      return hit<0?'':String(hit)
    },
    fly:id=>{taps.reset();choose(+id);flyTo(+id,Math.max(32,nav.view.zoom))},
    tap:(id,e)=>{
      if(!id)return
      taps.pick(id,mobile.matches||e.pointerType==='touch',()=>{
        choose(+id)
        message.textContent='Double-tap to fly · Read opens the selected verse'
      },()=>{choose(+id);read()})
    }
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
    if (!active()) return
    stopTest()
    request?.abort()
    host.classList.remove('whole')
    toggle.setAttribute('aria-pressed','false')
    const concentric=host.classList.contains('empyrean')
    start.setAttribute('aria-pressed',String(!concentric))
    rings.setAttribute('aria-pressed',String(concentric))
    taps.reset()
    nav.stop();nav.cancelTap()
  }
  async function show(i:number) {
    stopTest()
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
        centres=data.groups.map(group=>group.find(c=>c.length)?.[0]??-1)
        xyz=positions(data.groups,data.places.length)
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
      choose(Math.max(0,chosen))
      status()
      resize()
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
  toggle.onclick=()=>{if(!active())void show(Math.max(0,index))}
  return {active,exit,back:()=>{stopTest();taps.reset();status();canvas.focus({preventScroll:true});draw()}}
}
