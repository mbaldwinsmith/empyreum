export type CameraView={x:number,y:number,zoom:number,yaw:number,pitch:number,focus:boolean,pin:string}
export const homeView=():CameraView=>({x:0,y:0,zoom:1,yaw:0,pitch:0,focus:false,pin:''})
type Point=[number,number]
export function anchored(view:CameraView,factor:number,[x,y]:Point,limit:number,dx=0,dy=0){
  const zoom=Math.min(limit,Math.max(.6,view.zoom*factor)),k=zoom/view.zoom
  return {...view,x:x+(view.x-x)*k+dx,y:y+(view.y-y)*k+dy,zoom}
}

type Options={
  limit:number
  zoomAnchor?:()=>Point|undefined
  draw:()=>void
  focus:()=>void
  hit:(e:PointerEvent)=>string
  tap:(id:string,e:PointerEvent)=>void
  fly:(id:string)=>void
  hover?:(e:PointerEvent)=>void
  enabled?:()=>boolean
  flat?:boolean
  remember?:()=>()=>void
}

// Screen-space transforms keep the point under the fingers fixed at every depth.
// A whole drag, pinch or wheel burst contributes one camera history entry.
export function navigation(surface:HTMLElement,bar:HTMLElement,options:Options){
  let view=homeView(),frame=0,wheelTime=0
  const trail:(CameraView&{recall?:(()=>void)|undefined})[]=[]
  const back=bar.querySelector<HTMLButtonElement>('[data-back]')!
  const focus=bar.querySelector<HTMLButtonElement>('[data-focus]')!
  const pan=bar.querySelector<HTMLButtonElement>('[data-pan]')
  const points=new Map<number,Point>()
  let start:Point|undefined,drag=false,pending=0,prior='',when=0
  const enabled=()=>surface.isConnected&&surface.clientWidth>0&&(options.enabled?.()??true)
  const stop=()=>{cancelAnimationFrame(frame);frame=0}
  const cancelTap=()=>{clearTimeout(pending);prior=''}
  function save(){
    stop()
    cancelTap()
    wheelTime=0
    trail.push({...view,recall:options.remember?.()})
    if(trail.length>40)trail.shift()
    back.disabled=false
  }
  function set(next:CameraView){
    view=next
    focus.setAttribute('aria-pressed',String(view.focus))
    options.draw()
  }
  function restore(next=homeView()){
    stop();cancelTap();trail.length=0;back.disabled=true;wheelTime=0
    set(next)
  }
  // Pan offsets are in projected pixels, including those stored for Back.
  function rescale(x:number,y:number){
    stop()
    for(const v of trail){v.x*=x;v.y*=y}
    view={...view,x:view.x*x,y:view.y*y}
  }
  function undo(){
    stop();cancelTap();wheelTime=0
    const previous=trail.pop()
    if(previous){const {recall,...camera}=previous;recall?.();set(camera)}
    back.disabled=!trail.length
  }
  // The 3D map stores only camera coordinates in browser history.
  function snapshot(){
    return {view,previous:trail.map(({recall,...camera})=>camera),width:surface.clientWidth,height:surface.clientHeight}
  }
  function resume(saved:ReturnType<typeof snapshot>){
    restore(saved.view)
    trail.push(...saved.previous)
    back.disabled=!trail.length
    if(saved.width&&saved.height&&surface.clientWidth&&surface.clientHeight){
      rescale(surface.clientWidth/saved.width,surface.clientHeight/saved.height)
      options.draw()
    }
  }
  function bookmark(){
    const entry=trail.at(-1)
    return ()=>{
      const index=entry?trail.indexOf(entry):-1
      if(index<0)return false
      trail.length=index+1
      undo()
      return true
    }
  }
  function fly(next:CameraView){
    save()
    const before=view,time=performance.now()
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return set(next)
    function tick(now:number){
      if(!enabled())return
      const t=Math.min(1,Math.max(0,(now-time)/350)),f=t*t*(3-2*t)
      const v={...next}
      for(const key of ['x','y','zoom','yaw','pitch'] as const)v[key]=before[key]+(next[key]-before[key])*f
      set(t===1?next:v)
      if(t<1)frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
  }
  function centre(id:string,x:number,y:number,zoom:number,focus=false){
    const factor=zoom/view.zoom
    fly({...view,x:(view.x-x+surface.clientWidth/2)*factor,y:(view.y-y+surface.clientHeight/2)*factor,zoom,focus,pin:id})
  }
  function zoom(factor:number){
    save();set(anchored(view,factor,options.zoomAnchor?.()??[0,0],options.limit))
  }
  function reset(){save();set(homeView())}
  back.disabled=true
  back.setAttribute('aria-label','Back to previous camera view')
  back.onclick=undo
  focus.setAttribute('aria-pressed','false')
  focus.onclick=()=>{
    if(!view.focus)return options.focus()
    // Back retraces individual gestures. Leaving Focus skips any adjustments
    // made inside that mode and returns to the original framing.
    while(trail.at(-1)?.focus)trail.pop()
    if(trail.length)undo()
    else restore()
  }
  surface.oncontextmenu=e=>e.preventDefault()
  surface.onwheel=e=>{
    if(!enabled())return
    e.preventDefault()
    const rect=surface.getBoundingClientRect()
    const now=performance.now()
    if(!wheelTime||now-wheelTime>280)save()
    wheelTime=now
    const units=e.deltaMode===1?16:e.deltaMode===2?rect.height:1
    set(anchored(view,Math.exp(-e.deltaY*units*.002),[e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2],options.limit))
  }
  const pair=()=>{
    const [a,b]=[...points.values()] as [Point,Point]
    const r=surface.getBoundingClientRect()
    return {x:(a[0]+b[0]-r.left-r.right)/2,y:(a[1]+b[1]-r.top-r.bottom)/2,d:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))}
  }
  surface.onpointerdown=e=>{
    if(!enabled()||![0,2].includes(e.button))return
    stop()
    surface.setPointerCapture(e.pointerId)
    points.set(e.pointerId,[e.clientX,e.clientY])
    if(points.size===1){drag=false;start=[e.clientX,e.clientY]}
    else start=undefined
  }
  surface.onpointermove=e=>{
    const last=points.get(e.pointerId)
    if(!last)return options.hover?.(e)
    if(!enabled())return
    if(!drag&&start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<5)return
    // A touch move may arrive before native scrolling cancels capture.
    if(!drag&&e.pointerType==='touch'&&points.size===1&&getComputedStyle(surface).touchAction==='pan-y')return
    if(!drag){save();drag=true}
    const prev=points.size>1?pair():undefined
    points.set(e.pointerId,[e.clientX,e.clientY])
    if(prev){
      const now=pair()
      set(anchored(view,now.d/prev.d,[prev.x,prev.y],options.limit,now.x-prev.x,now.y-prev.y))
    }else{
      const x=e.clientX-last[0],y=e.clientY-last[1]
      if(options.flat||e.buttons===2||e.shiftKey||(pan?.getAttribute('aria-pressed')==='true'&&pan.offsetWidth))set({...view,x:view.x+x,y:view.y+y})
      else set({...view,yaw:view.yaw-x*.007/view.zoom,pitch:Math.max(-1.55,Math.min(1.55,view.pitch+y*.007/view.zoom))})
    }
  }
  surface.onlostpointercapture=surface.onpointercancel=e=>{if(points.delete(e.pointerId))start=undefined}
  surface.onpointerup=e=>{
    if(!points.delete(e.pointerId)||!start||drag||e.button!==0||!enabled()||Math.hypot(e.clientX-start[0],e.clientY-start[1])>6)return
    start=undefined
    pick(options.hit(e),e)
  }
  function pick(id:string,e:PointerEvent){
    const now=performance.now()
    if(id&&id===prior&&now-when<330){
      cancelTap()
      options.fly(id)
      return
    }
    cancelTap()
    prior=id;when=now
    pending=window.setTimeout(()=>{prior='';if(enabled())options.tap(id,e)},330)
  }
  surface.addEventListener('keydown',e=>{
    if(!enabled()||e.altKey||e.metaKey||e.ctrlKey||e.target!==surface)return
    if(e.key==='Backspace')undo()
    else if(e.key==='Home')reset()
    else if(e.key==='+'||e.key==='=')zoom(1.3)
    else if(e.key==='-')zoom(1/1.3)
    else if(e.key.toLowerCase()==='f')focus.click()
    else if(e.key.startsWith('Arrow')&&(e.shiftKey||options.flat)){
      save()
      set({...view,x:view.x+(e.key==='ArrowLeft'?-40:e.key==='ArrowRight'?40:0),y:view.y+(e.key==='ArrowUp'?-40:e.key==='ArrowDown'?40:0)})
    }else return
    e.preventDefault()
  })
  return {get view(){return view},pick,save,set,restore,rescale,undo,bookmark,snapshot,resume,fly,centre,zoom,reset,stop,cancelTap}
}
