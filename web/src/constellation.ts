import {portraitGroups} from './star-groups'
import {drawLabels} from './sky-labels'
import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial,
  LineSegments, PerspectiveCamera, Points, Scene, ShaderMaterial, Spherical,
  Vector3, WebGLRenderer
} from 'three'
import {navigation,type CameraView} from './sky-navigation'
import {preview} from './sky-preview'
import { orbitalPoint, ringPositions, type Orbit } from './empyrean'
import { software } from './software'
import { pickLines, type position, type Edge } from './cosmos'
import type { SkyData as Graph } from './layers'
type Dot = {id:string, name:string, colour:string, p:Vector3, x:number, y:number, visible:boolean}

// One draw call per population. The halo and diffraction spikes are clipped to the sprite.
function batch(data:number[], dust=false) {
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(data,3))
  return new Points(geometry,new ShaderMaterial({
    transparent:true, depthWrite:false, blending:AdditiveBlending,
    // The transparent canvas composites premultiplied light over the night sky.
    // An opaque sprite would paint a dark disc around each star.
    premultipliedAlpha:!dust,
    uniforms:{pixel:{value:1}},
    vertexShader:`
      uniform float pixel;
      ${dust?'':'attribute vec3 hue; attribute float lightness; varying float intensity;'}
      ${dust?'':'varying vec3 starColour;'}
      varying float seed;
      void main(){
        ${dust?'':'intensity=lightness;starColour=hue.x<0.?vec3(.34,.61,1.):hue;'}
        seed=fract(dot(position,vec3(74.17,110.2,59.3)));
        vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=pixel*clamp(3.4/-view.z,0.55,1.45)*${dust?'(0.6+seed*2.6)':'42.'};
      }`,
    fragmentShader:`
      ${dust?'':'varying float intensity;'}
      ${dust?'':'varying vec3 starColour;'}
      varying float seed;
      void main(){
        vec2 p=abs(gl_PointCoord*2.-1.);
        float r=length(p);
        if(r>1.) discard;
        ${dust?`
          vec3 tint=mix(vec3(.33,.56,1.),vec3(.98,.77,.52),smoothstep(.7,1.,seed));
          gl_FragColor=vec4(tint,(1.-r)*(.10+pow(seed,10.)*.44));
        `:`
          float crossLight=exp(-min(p.x,p.y)*55.)*pow(1.-r,3.);
          vec3 halo=starColour*.82*exp(-r*3.9);
          vec3 core=vec3(.97,.96,.93)*(1.-smoothstep(.085,.16,r)+1.6*crossLight);
          vec3 light=intensity*(halo+core)*(1.-smoothstep(.7,1.,r));
          gl_FragColor=vec4(light,min(1.,max(light.r,max(light.g,light.b))));
        `}
      }`
  }))
}

// Decorative dust occupies a tilted disc with a diffuse, deep background.
// None of these particles are pickable or serve as evidence for a connection.
function galaxy() {
  let seed=725
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const noise=()=>random()+random()+random()-1.5
  const data:number[]=[]
  for (let i=0;i<34000;i++) {
    if (i<9000) {
      data.push((random()-.5)*10,(random()-.5)*8,(random()-.5)*6)
      continue
    }
    const radius=random()**.83*1.65
    const phi=radius*4.4+(i%3)*2*Math.PI/3+noise()*.78
    const x=radius*Math.cos(phi), z=radius*Math.sin(phi)
    data.push(x, x*.24+z*.32+noise()*(.08+.25*radius), z)
  }
  return batch(data,true)
}

// Decorative guides share the star coordinates, but never enter link hit testing.
function tracks(bands:Orbit[]) {
  const coords:number[]=[]
  for (const {radius,extra} of bands) {
    const step=Math.PI*2/240
    for (let i=0;i<240;i++) {
      if (!extra || i%2===0) coords.push(...orbitalPoint(radius,i*step),...orbitalPoint(radius,(i+1)*step))
      if (!extra && i%10===0) coords.push(...orbitalPoint(radius-.013,i*step),...orbitalPoint(radius+.013,i*step))
    }
  }
  return new BufferGeometry().setAttribute('position',new Float32BufferAttribute(coords,3))
}

export function renderSky(canvas:HTMLCanvasElement, open:(id:string,double:boolean)=>void, inspect:(edges:Edge[])=>void, unavailable:()=>void,load:(id:string,signal:AbortSignal)=>Promise<string>,read:(id:string)=>void) {
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true})
  const renderer=context ? new WebGLRenderer({canvas,context,alpha:true,antialias:true}) : null
  const raster=renderer ? null : software(canvas)
  const scene=new Scene(), camera=new PerspectiveCamera(40,1,.05,30)
  camera.position.z=3.45
  const card=preview(document.getElementById('skyPreview') as HTMLButtonElement,load,read)
  const bar=document.getElementById('skyNav')!
  const field=new Group(), dust=galaxy()
  let islands:NonNullable<Graph['islands']>=[]
  let accent:Set<string>|undefined
  const stars=batch([])
  const rails=new LineSegments(tracks([]),new LineBasicMaterial({color:0x97bff2,transparent:true,opacity:.33}))
  const christ=document.getElementById('christ')!
  let inRings=false
  field.add(dust,rails,stars)
  scene.add(field)
  const layer=document.getElementById('labels')!
  const labels=Array.from({length:80},()=>{
    const label=document.createElement('span')
    layer.append(label)
    return label
  })
  let dots:Dot[]=[], selected='', hover='', width=0,height=0, stopped=false
  let edges:Graph['edges']=[]
  let visible:Edge[]=[]
  const neighbours=new Map<string,number>()
  const projectedDots=new Map<string,Dot>()
  let inventory=''
  const cameras=new Map<string,CameraView>()
  let returningToGroup=false
  const status=document.getElementById('skyState')!
  let lastView:CameraView|undefined
  const captions=drawLabels(layer,labels,group=>{
    const members=group.ids.flatMap(id=>projectedDots.get(id)??[])
    if(!members.length)return
    const xs=members.map(d=>d.x),ys=members.map(d=>d.y)
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
    const z=Math.min(12,Math.max(1.9,nav.view.zoom*Math.min(width*(width<510?.74:.69)/Math.max(1,right-left),height*.67/Math.max(1,bottom-top))))
    hover=''
    canvas.focus({preventScroll:true})
    nav.centre('',(left+right)/2,(top+bottom)/2,z)
  })
  const rows=document.getElementById('related')!
  let lastTrace='',lastLinks=''
  let shadeKey:string|undefined
  const draw=()=>{
    if (stopped || !width || !height) return
    const v=nav.view
    camera.position.setFromSpherical(new Spherical(3.45,Math.PI/2+v.pitch,v.yaw))
    camera.lookAt(0,0,0)
    camera.zoom=v.zoom
    camera.setViewOffset(width,height,-v.x,-v.y,width,height)
    const key=v.focus?selected:accent?'figure':''
    if(key!==shadeKey){
      shadeKey=key
      stars.geometry.setAttribute('lightness',new Float32BufferAttribute(dots.map(d=>
        d.id===selected||(accent??neighbours).has(d.id)?1:v.focus?.09:accent?neighbours.has(d.id)?.66:.43:1),1))
    }
    const glow=scaleStars(Math.min(devicePixelRatio,2))
    if (renderer) renderer.render(scene,camera)
    else raster!(camera,field,dust.geometry,rails.geometry,stars.geometry,glow)
    const projected=new Vector3().project(camera)
    const cx=(1+projected.x)*width/2, cy=(1-projected.y)*height/2
    if (inRings) {
      // The Chi-Rho belongs at the origin. Pinning it to an edge after a
      // flight can cover another star, a camera control or the instructions.
      const radius=christ.offsetWidth/2
      const clipped=cx<radius||cx>width-radius||cy<radius||cy>height-radius-24
      christ.style.visibility=clipped?'hidden':''
      christ.style.left=cx+'px'
      christ.style.top=cy+'px'
    }
    for (const dot of dots) {
      projected.copy(dot.p).applyMatrix4(field.matrixWorld).project(camera)
      dot.x=(1+projected.x)*width/2
      dot.y=(1-projected.y)*height/2
      dot.visible=Math.abs(projected.z)<1 && dot.x>0 && dot.x<width && dot.y>0 && dot.y<height
    }
    const zoom=v.zoom
    if(islands.length&&v!==lastView){
      lastView=v
      const overview=zoom<(width<510?1.5:1.35)
      let nearest:typeof islands[number]|undefined,dist=Infinity
      for(const g of islands)for(const id of g.ids){
        const d=projectedDots.get(id)
        if(!d?.visible)continue
        const delta=Math.hypot(d.x-width/2,d.y-height/2)
        if(delta<dist){nearest=g;dist=delta}
      }
      const hub=projectedDots.get(selected)
      const lead=hub?.visible&&Math.hypot(hub.x-width/2,hub.y-height/2)<22&&islands.find(g=>g.key)
      const message=overview&&zoom>=1.3&&lead?'Next + zooms into '+lead.name+' · Tap any group':overview?'Tap a group to zoom in · Pinch or scroll for labels':
        !nearest||dist>Math.min(width,height)*.42?'Pan to find stars · Back for groups':
        nearest.name+' · '+nearest.ids.length+' · '+(width<510?'Tap a star':'Select a star')+' · Back for groups'
      if(status.textContent!==message)status.textContent=message
    }
    let near:Dot|undefined,distance=(islands.length?20:Math.min(90,Math.min(width,height)*.18))**2
    if(!islands.length&&zoom>=2.9)for(const d of dots){
      if(!d.visible||v.focus&&d.id!==selected&&!(accent??neighbours).has(d.id))continue
      const delta=(d.x-width/2)**2+(d.y-height/2)**2
      if(delta<distance){distance=delta;near=d}
    }
    const pinned=projectedDots.get(v.pin)
    const target=projectedDots.get(hover)??(pinned?.visible&&Math.hypot(pinned.x-width/2,pinned.y-height/2)<45?pinned:near)
    if(target&&!(accent&&target.id===selected&&!hover)&&(zoom>=2.9||!v.focus&&v.pin&&pinned?.visible)){
      const line=visible.find(e=>e.to===target.id||e.from===target.id) as {caption?:string}|undefined
      card(target.id,target.name,target.id===selected?'':line?.caption===target.name?'':line?.caption??'')
    }else card()
    captions(width,height,dots,projectedDots,selected,neighbours,accent,hover,v.pin,zoom,v.focus,islands)
    const traced=hover||v.pin
    if(traced!==lastTrace){
      rows.querySelector('.traced')?.classList.remove('traced')
      if(traced)rows.querySelector('[data-star="'+CSS.escape(traced)+'"]')?.classList.add('traced')
      lastTrace=traced
    }
  }
  let original=new Map<string,Vector3>()
  function adaptGroups(){
    if(!islands.length)return
    const portrait=width<510&&islands.length>=6&&islands.length<=14
    const slots=portrait?portraitGroups(islands):undefined
    for(const dot of dots){
      const point=slots?.get(dot.id)
      if(point)dot.p.set(...point)
      else dot.p.copy(original.get(dot.id)!)
    }
    stars.geometry.setFromPoints(dots.map(d=>d.p))
    stars.geometry.computeBoundingSphere()
  }
  function scaleScene() {
    const scale=Math.min(1,camera.aspect)
    if(islands.length&&width<510)field.scale.set(camera.aspect,1,.85)
    else if(accent) field.scale.set(Math.min(2,camera.aspect),Math.min(1,scale*1.45),.85)
    else if (inRings) field.scale.set(Math.min(2,camera.aspect)*.95,Math.max(.8,scale)*.9,.85)
    else field.scale.set(Math.min(2,camera.aspect),Math.max(.85,scale),Math.min(1,scale+.2))
  }
  function scaleStars(pixel:number) {
    const factor=inRings?Math.max(.48,Math.min(1,width/510,height/390)):width<500?.78:1
    const reduced=!!islands.length&&nav.view.zoom<1.5
    const glow=reduced?(width<510&&islands.length>8?.43:.59):1
    stars.material.uniforms.pixel!.value=pixel*factor*glow
    return glow
  }
  // Rotation changes the arrangement of grouped stars. The star nearest
  // the centre can differ on the way back. Reuse the original framing
  // until an actual camera action or graph change ends the resize sequence.
  let framing:{width:number,height:number,initial:CameraView,latest:CameraView}|undefined
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h||stopped)return
    // Portrait groups can change their 3D arrangement on rotation. Keep
    // the nearest visible star at its relative position through reflow.
    let anchor:Dot|undefined,dx=0,dy=0
    const resized=width>0&&height>0&&(width!==w||height!==h)
    if(resized){
      if(framing?.latest!==nav.view)framing={width,height,initial:nav.view,latest:nav.view}
      let best=Infinity
      if(nav.view.x||nav.view.y)for(const dot of dots){
        if(!dot.visible)continue
        const distance=Math.hypot(dot.x-width/2,dot.y-height/2)
        if(distance<best){anchor=dot;best=distance}
      }
      if(anchor){dx=anchor.x*w/width;dy=anchor.y*h/height}
      nav.rescale(w/width,h/height)
    }
    width=w
    height=h
    camera.aspect=width/height
    camera.updateProjectionMatrix()
    scaleScene()
    adaptGroups()
    const pixel=Math.min(devicePixelRatio,2)
    if (renderer) {
      renderer.setPixelRatio(pixel)
      renderer.setSize(width,height,false)
    } else {
      canvas.width=Math.round(width*pixel)
      canvas.height=Math.round(height*pixel)
    }
    dust.material.uniforms.pixel!.value=pixel*(width<500?.73:1)
    draw()
    if(framing && framing.width===w && framing.height===h && resized){
      nav.set(framing.initial)
      framing=undefined
    }else if(resized){
      if(anchor)nav.set({...nav.view,x:nav.view.x+dx-anchor.x,y:nav.view.y+dy-anchor.y})
      if(framing)framing.latest=nav.view
    }
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  function centre(id=selected,zoom=nav.view.zoom){
    const d=projectedDots.get(id)
    if(d)nav.centre(id,d.x,d.y,zoom)
  }
  function fit(){
    const d=projectedDots.get(selected)
    if(!d)return
    const group=[d,...Array.from((accent??neighbours).keys(),id=>projectedDots.get(id)!).filter(Boolean)]
    const xs=group.map(p=>p.x),ys=group.map(p=>p.y)
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
    const widest=Math.max(0,...Array.from(layer.querySelectorAll('span.current:not([hidden])'),el=>el.getBoundingClientRect().width))
    const margin=Math.min(width*.16,Math.max(width<500?44:72,widest/2))
    const safeWidth=width-2*margin-42,safeHeight=height-Math.min(190,height*.49)
    const z=Math.max(.6,Math.min(2.8,nav.view.zoom*Math.min(safeWidth/Math.max(1,right-left),safeHeight/Math.max(1,bottom-top))))
    const k=nav.view.zoom/z
    nav.centre(d.id,(left+right)/2+18*k,(top+bottom)/2-6*k,z,true)
  }
  function move(yaw:number,pitch:number){
    nav.save()
    nav.set({...nav.view,yaw:nav.view.yaw+yaw,pitch:Math.min(1.55,Math.max(-1.55,nav.view.pitch+pitch))})
  }
  canvas.onkeydown=e=>{
    if(e.shiftKey||e.ctrlKey||e.altKey||e.metaKey)return
    const actions:Record<string,()=>void>={
      ArrowLeft:()=>move(-.16,0),ArrowRight:()=>move(.16,0),
      ArrowUp:()=>move(0,-.16),ArrowDown:()=>move(0,.16),Enter:()=>centre()
    }
    if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]!()}
  }
  document.getElementById('closer')!.onclick=()=>{
    // When zooming straight towards an empty gap between groups, follow
    // the largest group. Pinch and wheel keep their exact pointer anchors.
    const v=nav.view
    const hub=projectedDots.get(selected)
    if(islands.length&&hub?.visible&&v.zoom>=1.3&&Math.hypot(hub.x-width/2,hub.y-height/2)<22){
      const group=islands.find(g=>g.key)??islands[0]!
      const members=group.ids.map(id=>projectedDots.get(id)!)
      const mean=(axis:'x'|'y')=>members.reduce((sum,d)=>sum+d[axis],0)/members.length
      nav.centre('',mean('x'),mean('y'),Math.min(12,v.zoom*1.55))
    }else nav.zoom(1.3)
  }
  document.getElementById('farther')!.onclick=()=>nav.zoom(1/1.3)
  document.getElementById('reset')!.onclick=()=>nav.reset()

  function nearest(e:PointerEvent) {
    // In short viewports a neighbouring caption can cover the centred star.
    const target=projectedDots.get(selected)
    if (target?.visible && Math.hypot(target.x-e.offsetX,target.y-e.offsetY)<9) return selected
    for (const label of labels) {
      if (label.hidden) continue
      const b=label.getBoundingClientRect()
      if (b.left<=e.clientX && b.right>=e.clientX && b.top<=e.clientY && b.bottom>=e.clientY) return label.dataset.id!
    }
    // Extend small markers to a thumb-sized target without stealing a
    // direct hit on another label. Prefer the nearest centre in shared space.
    if(e.pointerType==='touch'){
      let hit='',closest=Infinity
      for(const d of dots){
        const delta=Math.hypot(d.x-e.offsetX,d.y-e.offsetY)
        if(d.visible&&delta<10&&delta<closest){hit=d.id;closest=delta}
      }
      if(hit)return hit
      for(const label of labels){
        if(label.hidden||!label.classList.contains('current'))continue
        const r=label.getBoundingClientRect()
        const dx=Math.abs(e.clientX-r.left-r.width/2),dy=Math.abs(e.clientY-r.top-r.height/2)
        const distance=Math.hypot(dx,dy)
        if(dx<=Math.max(22,r.width/2)&&dy<=22&&distance<closest){
          hit=label.dataset.id!
          closest=distance
        }
      }
      if(hit)return hit
    }
    let best='', distance=e.pointerType==='touch'?22:15
    for (const d of dots) {
      const delta=Math.hypot(d.x-e.offsetX,d.y-e.offsetY)
      if (d.visible && delta<distance) {best=d.id; distance=delta}
    }
    return best
  }
  function linesAt(e:PointerEvent) {
    return pickLines(visible,projectedDots,e.offsetX,e.offsetY,e.pointerType==='touch'?12:6)
  }
  const hint=document.createElement('div')
  hint.id='lineHint'
  hint.hidden=true
  layer.append(hint)
  const highlight=(id:string)=>{
    if (hover===id) return
    hover=id
    canvas.style.cursor=id?'pointer':'grab'
    draw()
  }
  const highlightRow=(event:Event)=>{
    const row=(event.target as Element).closest<HTMLElement>('[data-star]')
    if(row)highlight(row.dataset.star??'')
  }
  rows.addEventListener('pointerover',highlightRow)
  rows.addEventListener('focusin',highlightRow)
  rows.addEventListener('pointerleave',()=>highlight(''))
  rows.addEventListener('focusout',()=>highlight(''))
  window.addEventListener('sky-density',draw)
  function hoverStar(e:PointerEvent){
    hint.hidden=true
    if (e.buttons) highlight('')
    else if (e.pointerType!=='touch') {
      const id=nearest(e)
      const lines=id?[]:linesAt(e)
      const edge=lines[0]
      highlight(id||(edge?(edge.from===selected?edge.to:edge.from):''))
      canvas.style.cursor=id || lines.length?'pointer':'grab'
      if (lines.length) {
        hint.textContent=lines.map(edge=>(visible.indexOf(edge)+1)+' · '+
          ((edge as import('./network').Connection).caption??'Reference')).join(' / ')
        hint.style.left=Math.max(0,Math.min(width-175,e.offsetX+8))+'px'
        hint.style.top=Math.max(0,e.offsetY-40)+'px'
        hint.hidden=false
      }
    }
  }
  canvas.onpointerleave=()=>{hint.hidden=true;highlight('')}
  // Button and keyboard zoom have no pointer to aim at. Keep the selected
  // star fixed, unless the user has panned away or is exploring groups.
  function zoomAnchor():[number,number]|undefined{
    const hub=projectedDots.get(selected)
    if(!islands.length&&hub?.visible)return [hub.x-width/2,hub.y-height/2]
  }
  const nav=navigation(canvas,bar,{limit:12,draw,focus:fit,hit:nearest,hover:hoverStar,zoomAnchor,
    enabled:()=>!stopped,
    fly:id=>{highlight('');open(id,true)},
    tap:(id,e)=>{
      if(id&&projectedDots.has(id)){
        highlight('')
        if(labels.some(l=>!l.hidden && l.dataset.fly && l.dataset.id===id))
          centre(id,Math.max(2,nav.view.zoom))
        else open(id,false)
      }
      else {
        const chosen=linesAt(e)
        if(chosen.length)inspect(chosen)
      }
    }
  })
  canvas.addEventListener('pointerdown',()=>{hint.hidden=true;highlight('')})

  canvas.addEventListener('webglcontextlost',()=>{
    stopped=true
    nav.stop()
    observer.disconnect()
    nav.cancelTap()
    renderer?.dispose()
    unavailable()
  },{once:true})
  resize()
  return {
    draw, snapshot:nav.snapshot,resume:nav.resume,
    fly(id:string){centre(id,Math.max(2,nav.view.zoom))},
    update(graph:Graph, locate:typeof position, base=Array.from(graph.stars.keys()), bands?:Orbit[]) {
      islands=graph.islands??[]
      canvas.parentElement!.classList.toggle('grouped',islands.length>0)
      accent=graph.accent??(islands.length>1?new Set(islands.flatMap(g=>g.ids)):undefined)
      layer.classList.toggle('figureMap',!!accent)
      edges=graph.edges
      const key=JSON.stringify([!!bands,base,islands.map(g=>[g.key,g.ids])])
      if (inventory===key && dots.length===graph.stars.size && dots.every(d=>graph.stars.get(d.id)?.label===d.name)) return
      nav.stop()
      hover=''
      if (inventory) {
        cameras.set(inventory,nav.view)
        if (cameras.size>24) cameras.delete(cameras.keys().next().value!)
      }
      framing=undefined
      const previousKey=inventory
      inventory=key
      inRings=!!bands
      scaleScene()
      dust.geometry.setDrawRange(0,bands||islands.length?12000:34000)
      rails.geometry.dispose()
      rails.geometry=tracks(bands??[])
      const points=bands && ringPositions(bands)
      projectedDots.clear()
      dots=Array.from(graph.stars.values(),star=>{
        const p=new Vector3(...(points?.get(star.id)??locate(star.id)))
        return {id:star.id,name:star.label,colour:star.colour??'',p,x:0,y:0,visible:false}
      })
      stars.geometry.dispose()
      stars.geometry=new BufferGeometry().setFromPoints(dots.map(d=>d.p))
      original=new Map(dots.map(d=>[d.id,d.p.clone()]))
      adaptGroups()
      lastView=undefined
      const colours=dots.flatMap(d=>d.colour?[1,3,5].map(i=>parseInt(d.colour.slice(i,i+2),16)/255):[-1,0,0])
      stars.geometry.setAttribute('hue',new Float32BufferAttribute(colours,3))
      for (const dot of dots) projectedDots.set(dot.id,dot)
      shadeKey=undefined
      returningToGroup=key!==previousKey && islands.length>0 && cameras.has(inventory)
      if(key!==previousKey)nav.restore(cameras.get(inventory))
    },
    select(id:string, focus:boolean) {
      hint.hidden=true
      const changed=id!==selected
      selected=id
      shadeKey=undefined
      visible=edges.filter(e=>e.from===id || e.to===id)
      neighbours.clear()
      visible.forEach((e,i)=>neighbours.set(e.from===id?e.to:e.from,i+1))
      const linksKey=JSON.stringify([...(accent??neighbours).keys()])
      const refit=nav.view.focus&&(changed||lastLinks!==linksKey)
      lastLinks=linksKey
      lastTrace=hover=''
      draw()
      // A restored group may deliberately have its hub outside the frame.
      const restored=returningToGroup
      returningToGroup=false
      if(restored && islands.some(g=>g.ids.some(id=>projectedDots.get(id)?.visible)))return
      if(refit)fit()
      else if (focus || (changed&&width && height && !dots.find(d=>d.id===id)?.visible)) {
        if (inRings) nav.reset()
        else centre()
      }
    }
  }
}
