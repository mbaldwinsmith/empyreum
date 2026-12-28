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

export function renderSky(canvas:HTMLCanvasElement, open:(id:string,pointerType:string)=>void, inspect:(edges:Edge[])=>void, unavailable:()=>void,load:(id:string,signal:AbortSignal)=>Promise<string>,read:(id:string)=>void) {
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true})
  const renderer=context ? new WebGLRenderer({canvas,context,alpha:true,antialias:true}) : null
  const raster=renderer ? null : software(canvas)
  const scene=new Scene(), camera=new PerspectiveCamera(40,1,.05,30)
  camera.position.z=3.45
  const card=preview(document.getElementById('skyPreview') as HTMLButtonElement,load,read)
  const bar=document.getElementById('skyNav')!
  const field=new Group(), dust=galaxy()
  const links=new LineSegments(new BufferGeometry().setFromPoints([]),new LineBasicMaterial({color:0xc3daf7,transparent:true,opacity:.75}))
  const gold=new LineSegments(new BufferGeometry().setFromPoints([]),new LineBasicMaterial({color:0xffcd71,transparent:true,opacity:.98}))
  let accent:Set<string>|undefined
  const stars=batch([])
  const rails=new LineSegments(tracks([]),new LineBasicMaterial({color:0x97bff2,transparent:true,opacity:.33}))
  const christ=document.getElementById('christ')!
  let inRings=false
  field.add(dust,rails,stars,links,gold)
  scene.add(field)
  const layer=document.getElementById('labels')!
  const labels=Array.from({length:24},()=>{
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
  const positions=new Map<string,Vector3>()
  let shadeKey:string|undefined
  const draw=()=>{
    if (stopped || !width || !height) return
    const v=nav.view
    camera.position.setFromSpherical(new Spherical(3.45,Math.PI/2+v.pitch,v.yaw))
    camera.lookAt(0,0,0)
    camera.zoom=v.zoom
    camera.setViewOffset(width,height,-v.x,-v.y,width,height)
    const key=v.focus?selected:''
    if(key!==shadeKey){
      shadeKey=key
      stars.geometry.setAttribute('lightness',new Float32BufferAttribute(dots.map(d=>
        !v.focus||d.id===selected||neighbours.has(d.id)?1:.12),1))
    }
    if (renderer) renderer.render(scene,camera)
    else raster!(camera,field,dust.geometry,rails.geometry,links.geometry,gold.geometry,stars.geometry,!!accent)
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
    const used:{x:number,y:number,r:number}[]=[]
    const controlsBox=document.getElementById('camera')!.getBoundingClientRect()
    const viewport=canvas.getBoundingClientRect()
    const zoom=v.zoom
    let near:Dot|undefined,distance=Infinity
    if(zoom>=2.9)for(const d of dots){
      if(!d.visible)continue
      const delta=(d.x-width/2)**2+(d.y-height/2)**2
      if(delta<distance){distance=delta;near=d}
    }
    const pinned=projectedDots.get(v.pin)
    const target=projectedDots.get(hover)??(pinned?.visible&&Math.hypot(pinned.x-width/2,pinned.y-height/2)<45?pinned:near)
    if(target&&(zoom>=2.9||!v.focus&&v.pin&&pinned?.visible)){
      const line=visible.find(e=>e.to===target.id||e.from===target.id) as {caption?:string}|undefined
      card(target.id,target.name,target.id===selected?'':line?.caption===target.name?'':line?.caption??'')
    }else card()
    const priority=(d:Dot)=>d.id===hover||d.id===v.pin?3:d.id===selected?2:accent?.has(d.id)?1.5:neighbours.has(d.id)?1:0
    const barWidth=bar.offsetWidth
    const ordered=dots.filter(d=>d.visible).sort((a,b)=>priority(b)-priority(a))
    for (const d of ordered) {
      if(!priority(d)&&(v.focus||accent&&zoom<1.2))continue
      if(zoom<.85&&priority(d)<1.5)continue
      let y=d.y>height-52 || (inRings && d.y<cy && d.y>40)?d.y-25:d.y+25
      // Reserve space for the camera on long subject labels, including narrow phones.
      const room=controlsBox.width && viewport.y+y>controlsBox.top-30 &&
        viewport.y+y<controlsBox.bottom+30 ? controlsBox.left-viewport.x-5 : width
      let r=accent&&neighbours.has(d.id)?Math.min(width<500?62:96,(room-6)/2):d.colour?Math.max(1,Math.min(125,(room-6)/2,10+d.name.length*5)):Math.min(115,24+d.name.length*4.8)
      let x=Math.max(r+2,Math.min(room-r-2,d.x))
      // A numbered marker keeps a crowded page identifiable. As stars separate
      // on zoom, switch to captions without covering another highlighted star.
      let badge=false
      if(accent?.has(d.id)&&d.id!==hover){
        const active=ordered.filter(b=>b!==d&&accent!.has(b.id))
        const fits=(xx:number,yy:number,half:number)=>yy>12&&yy<height-12&&xx>half&&xx<width-half&&
          !(viewport.x+xx+half>controlsBox.left&&viewport.y+yy>controlsBox.top-14&&controlsBox.width)&&
          !used.some(b=>Math.abs(xx-b.x)<half+b.r&&Math.abs(yy-b.y)<25)&&
          !active.some(b=>Math.abs(xx-b.x)<half+12&&Math.abs(yy-b.y)<22)
        const caption=[d.y+24,d.y-24].find(yy=>fits(x,yy,r))
        if(caption!==undefined&&(zoom>1.12||width>=500||visible.length<=8))y=caption
        else{
          badge=true
          r=neighbours.get(d.id)!>99?17:12
          const point=[[0,0],[0,-21],[0,21],[-22,0],[22,0]].find(([a,b])=>fits(d.x+a!,d.y+b!,r))
          if(!point)continue
          x=d.x+point[0]!
          y=d.y+point[1]!
        }
      }
      if(zoom>=1.9&&!badge){
        r=Math.min(width*.42,Math.max(r,Math.min(220,d.name.length*5+24)))
        x=Math.max(r+2,Math.min(room-r-2,d.x))
      }
      if(y>height-62&&x-r<barWidth+15)continue
      const behindControls=viewport.x+x+r>controlsBox.left && viewport.y+y>controlsBox.top-14 &&
        viewport.y+y<controlsBox.bottom+14
      if (priority(d)<2 && (behindControls || d.x>room || y<14 || y>height-15)) continue
      if (inRings && priority(d)<2 && (behindControls || y<10 || y>height-35 ||
          (Math.abs(x-cx)<r+40 && Math.abs(y-cy)<60) ||
          ordered.some(b=>b!==d && Math.abs(x-b.x)<r && Math.abs(y-b.y)<11))) continue
      if ((!priority(d) && (behindControls || Math.abs(d.x-x)>10 || y<10 || y>height-37 ||
          used.some(b=>Math.abs(x-b.x)<r+b.r+12 && Math.abs(y-b.y)<55) ||
          ordered.some(b=>b!==d && Math.abs(x-b.x)<r && Math.abs(y-b.y)<16))) ||
          used.some(b=>Math.abs(x-b.x)<r+b.r && Math.abs(y-b.y)<23)) continue
      if(accent&&priority(d)<1.5&&ordered.some(b=>b!==d&&neighbours.has(b.id)&&Math.abs(x-b.x)<r+4&&Math.abs(y-b.y)<14))continue
      const label=labels[used.length]!
      label.hidden=false
      const n=neighbours.get(d.id)
      // Long collection titles and intermediary chains remain complete in the list.
      const name=zoom<1.9&&d.colour && d.name.length>44?d.name.slice(0,43)+'…':d.name
      label.textContent=badge?String(n):(n?n+' · ':'')+name
      label.style.color=d.colour
      label.style.maxWidth=2*r+'px'
      label.className=priority(d)>=2?'highlight':badge?'neighbour current badge':accent?.has(d.id)?'neighbour current':n?'neighbour':''
      label.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)'
      label.style.setProperty('--dx',d.x-x+'px')
      label.style.setProperty('--dy',d.y-y+'px')
      label.dataset.id=d.id
      used.push({x,y,r})
      if (used.length>=Math.min(labels.length,Math.round(Math.max(accent?9:5,width*height/32500)*zoom))) break
    }
    for (let i=used.length;i<labels.length;i++) labels[i]!.hidden=true
  }
  function scaleScene() {
    const scale=Math.min(1,camera.aspect)
    if(accent) field.scale.set(Math.min(2,camera.aspect),Math.min(1,scale*1.45),.85)
    else if (inRings) field.scale.set(Math.min(2,camera.aspect)*.95,Math.max(.8,scale)*.9,.85)
    else field.scale.set(Math.min(2,camera.aspect),Math.max(.85,scale),Math.min(1,scale+.2))
  }
  function scaleStars(pixel:number) {
    const factor=inRings?Math.max(.48,Math.min(1,width/510,height/390)):width<500?.78:1
    stars.material.uniforms.pixel!.value=pixel*factor
  }
  function resize() {
    width=canvas.clientWidth
    height=canvas.clientHeight
    if (!width || !height || stopped) return
    camera.aspect=width/height
    camera.updateProjectionMatrix()
    scaleScene()
    const pixel=Math.min(devicePixelRatio,2)
    if (renderer) {
      renderer.setPixelRatio(pixel)
      renderer.setSize(width,height,false)
    } else {
      canvas.width=Math.round(width*pixel)
      canvas.height=Math.round(height*pixel)
    }
    scaleStars(pixel)
    dust.material.uniforms.pixel!.value=pixel*(width<500?.73:1)
    draw()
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
    let zoom=3
    for(const id of neighbours.keys()){
      const other=projectedDots.get(id)
      if(!other)continue
      zoom=Math.min(zoom,nav.view.zoom*Math.min(Math.max(width*.28,width/2-64)/Math.max(1,Math.abs(d.x-other.x)),
        Math.max(height*.25,height/2-62)/Math.max(1,Math.abs(d.y-other.y))))
    }
    nav.centre(d.id,d.x,d.y,zoom,true)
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
  document.getElementById('closer')!.onclick=()=>nav.zoom(1.3)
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
  function hoverStar(e:PointerEvent){
    hint.hidden=true
    if (e.buttons) highlight('')
    else if (e.pointerType!=='touch') {
      const id=nearest(e)
      highlight(id)
      const lines=id?[]:linesAt(e)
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
  const nav=navigation(canvas,bar,{limit:12,draw,focus:fit,hit:nearest,hover:hoverStar,
    enabled:()=>!stopped,
    fly:id=>{hover='';centre(id,Math.max(2,nav.view.zoom))},
    tap:(id,e)=>{
      if(id&&projectedDots.has(id)){highlight('');open(id,e.pointerType)}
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
    update(graph:Graph, locate:typeof position, base=Array.from(graph.stars.keys()), bands?:Orbit[]) {
      accent=graph.accent
      layer.classList.toggle('figureMap',!!accent)
      edges=graph.edges
      const key=JSON.stringify([!!bands,base])
      if (inventory===key && dots.length===graph.stars.size && dots.every(d=>graph.stars.get(d.id)?.label===d.name)) return
      nav.stop()
      hover=''
      if (inventory) {
        cameras.set(inventory,nav.view)
        if (cameras.size>24) cameras.delete(cameras.keys().next().value!)
      }
      const previousKey=inventory
      inventory=key
      inRings=!!bands
      scaleScene()
      scaleStars(Math.min(devicePixelRatio,2))
      dust.geometry.setDrawRange(0,bands?12000:34000)
      rails.geometry.dispose()
      rails.geometry=tracks(bands??[])
      const points=bands && ringPositions(bands)
      projectedDots.clear()
      positions.clear()
      dots=Array.from(graph.stars.values(),star=>{
        const p=new Vector3(...(points?.get(star.id)??locate(star.id)))
        positions.set(star.id,p)
        return {id:star.id,name:star.label,colour:star.colour??'',p,x:0,y:0,visible:false}
      })
      stars.geometry.dispose()
      stars.geometry=new BufferGeometry().setFromPoints(dots.map(d=>d.p))
      const colours=dots.flatMap(d=>d.colour?[1,3,5].map(i=>parseInt(d.colour.slice(i,i+2),16)/255):[-1,0,0])
      stars.geometry.setAttribute('hue',new Float32BufferAttribute(colours,3))
      for (const dot of dots) projectedDots.set(dot.id,dot)
      shadeKey=undefined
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
      links.material.opacity=accent ? .43 : .75
      for(const mesh of [links,gold]){
        mesh.geometry.dispose()
        const lines=visible.filter(e=>!!accent?.has(e.to)===(mesh===gold))
        mesh.geometry=new BufferGeometry().setFromPoints(lines.flatMap(e=>[positions.get(e.from)!,positions.get(e.to)!]))
      }
      draw()
      if(changed&&nav.view.focus)fit()
      else if (focus || (changed&&width && height && !dots.find(d=>d.id===id)?.visible)) {
        if (inRings) nav.reset()
        else centre()
      }
    }
  }
}
