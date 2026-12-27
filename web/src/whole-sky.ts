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
  return (xy:Float32Array,ratio:number,zoom:number)=>{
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
      const light=large?255:65+((j*73)%172)
      pixels[i]=gold?255:129
      pixels[i+1]=gold?212:188
      pixels[i+2]=gold?140:255
      pixels[i+3]=pixels[i+3]!+light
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
  let chosen=0,view=overview(),width=0,height=0,ratio=1
  let request:AbortController|undefined,testing=false,animation=0,timer=0
  const active=()=>host.classList.contains('whole')
  const place=()=>data.places[chosen]!
  const label=()=>reference(scripture.editions,place())

  // Name a few widely spaced books without covering the selected address.
  function labels(x:number,y:number) {
    const limit=Math.min(names.length,Math.floor(width*height/46000))
    const used=[[x,y+14]]
    if (view.zoom<=4) for (let i=0;i<centres.length && used.length<=limit;i++) {
      const j=centres.length-1-i
      const id=centres[j]!
      if (id<0 || j===place().book) continue
      const cx=xy[2*id]!,cy=xy[2*id+1]!+Math.min(width,height)*.047*view.zoom
      if (cx<60 || cx>width-60 || cy<15 || cy>height-36) continue
      if (used.some(([a,b])=>Math.hypot((a!-cx)*.7,b!-cy)<Math.min(width,height)*.21)) continue
      const name=names[used.length-1]!
      name.textContent=scripture.editions[index]!.books[j]!.name
      name.style.left=cx+'px'
      name.style.top=cy+'px'
      name.hidden=false
      used.push([cx,cy])
    }
    for(let i=used.length-1;i<names.length;i++) names[i]!.hidden=true
  }

  function draw() {
    if (!xyz || index<0 || !active() || !width || !height || testing || !paint) return
    project(xyz,xy,view,width,height)
    paint(xy,ratio,view.zoom)
    const x=xy[2*chosen]!,y=xy[2*chosen+1]!
    labels(x,y)
    mark.hidden=x<0 || y<0 || x>width || y>height
    mark.style.left=x+'px'
    mark.style.top=y+'px'
    mark.classList.toggle('above',y>height-42)
    mark.style.setProperty('--shift',Math.max(0,Math.min(width/2,84)-x)-Math.max(0,x-width+Math.min(width/2,84))+'px')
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
    message.textContent=paint?'Drag to rotate · Select a star, then zoom in':'Graphics unavailable. Choose a passage below.'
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
    if (centre) view.anchor=chosen
    draw()
  }
  function reset() { view=overview();taps.reset();status();draw() }
  function zoom(factor:number) {
    view.zoom=Math.min(200,Math.max(1,view.zoom*factor))
    view.anchor=view.zoom===1?-1:chosen
    draw()
  }
  function navigate(i:number) { taps.reset();choose(i,view.zoom>1);status() }
  book.onchange=()=>navigate(data.groups[+book.value]!.find(c=>c.length)![0]!)
  chapter.onchange=()=>navigate(data.groups[+book.value]![+chapter.value]![0]!)
  verse.onchange=()=>navigate(+verse.value)
  el('fieldIn').onclick=()=>zoom(2)
  el('fieldOut').onclick=()=>zoom(.5)
  el('fieldReset').onclick=reset
  el('fieldFocus').onclick=()=>{view.anchor=chosen;view.zoom=Math.max(8,view.zoom);draw()}
  function read() { taps.reset();stopTest();open(place()) }
  el('fieldRead').onclick=read

  const touches=new Map<number,[number,number]>()
  let down:[number,number]|undefined
  function span() {
    const [a,b]=Array.from(touches.values())
    return a && b?Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1])):1
  }
  canvas.onpointerdown=e=>{
    if (!xyz || testing || e.button!==0) return
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId,[e.clientX,e.clientY])
    down=touches.size===1?[e.clientX,e.clientY]:undefined
  }
  canvas.onpointermove=e=>{
    const prior=touches.get(e.pointerId)
    if (!prior || testing) return
    const distance=span()
    touches.set(e.pointerId,[e.clientX,e.clientY])
    if (touches.size>1) return zoom(span()/distance)
    if (down && Math.hypot(e.clientX-down[0],e.clientY-down[1])<6) return
    down=undefined
    view.yaw+=(e.clientX-prior[0])*.006
    view.pitch+=(e.clientY-prior[1])*.006
    draw()
  }
  const cancelPointer=(e:PointerEvent)=>{if(touches.delete(e.pointerId)) down=undefined}
  canvas.onlostpointercapture=cancelPointer
  canvas.onpointercancel=cancelPointer
  canvas.onpointerup=e=>{
    if (!touches.delete(e.pointerId) || !down || testing) return
    const valid=Math.hypot(e.clientX-down[0],e.clientY-down[1])<6
    down=undefined
    if (!valid) return
    const hit=nearest(xy,e.offsetX,e.offsetY,e.pointerType==='touch'?18:11)
    if (hit<0) return
    taps.pick(String(hit),mobile.matches || e.pointerType==='touch',()=>{
      choose(hit)
      message.textContent='Tap the same star again to read'
    },()=>{choose(hit);read()})
  }
  canvas.onwheel=e=>{if(xyz && !testing){e.preventDefault();zoom(Math.exp(-e.deltaY*.002))}}
  canvas.onkeydown=e=>{
    if (!xyz || testing) return
    if (e.key==='Home') reset()
    else if (e.key==='Enter') read()
    else if (e.key==='+' || e.key==='=') zoom(2)
    else if (e.key==='-') zoom(.5)
    else if (e.key==='ArrowLeft' || e.key==='ArrowRight') navigate(Math.max(0,Math.min(data.places.length-1,chosen+(e.key==='ArrowLeft'?-1:1))))
    else return
    e.preventDefault()
  }

  function stopTest(reason='') {
    if (!testing) return
    testing=false
    cancelAnimationFrame(animation)
    clearTimeout(timer)
    el('fieldCamera').inert=false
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
    down=undefined
    touches.clear()
    el('versePanel').inert=true
    el('fieldCamera').inert=true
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
    touches.clear()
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
        view=overview()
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
