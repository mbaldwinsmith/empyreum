// A seeded, static sky behind the addressable field. Dust is never pickable.
export function night(stage:HTMLElement){
  const c=document.createElement('canvas')
  c.className='night'
  stage.prepend(c)
  const ctx=c.getContext('2d')
  return (w:number,h:number,ratio:number)=>{
    if(!ctx)return
    c.width=w*ratio;c.height=h*ratio
    ctx.scale(ratio,ratio)
    let seed=429
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const size=Math.min(w,h)
    const blue=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,size*.78)
    blue.addColorStop(0,'#111d40');blue.addColorStop(.55,'#09132d');blue.addColorStop(1,'#040818')
    ctx.fillStyle=blue;ctx.fillRect(0,0,w,h)
    ctx.globalCompositeOperation='lighter'
    for(let i=0;i<w*h/94;i++){
      const x=rand()*w,y=rand()*h,r=.25+rand()**6*1.2
      ctx.globalAlpha=.13+rand()**4*.55
      ctx.fillStyle=i%6?'#a2bceb':'#ffdcaa'
      ctx.fillRect(x,y,r,r)
      if(i%143===0)beacon(ctx,x,y,3+rand()*4,'#94bdff')
    }
  }
}
export function beacon(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,colour:string){
  const light=ctx.createRadialGradient(x,y,0,x,y,r)
  light.addColorStop(0,'#fff');light.addColorStop(.18,colour+'91');light.addColorStop(1,colour+'00')
  ctx.fillStyle=light;ctx.fillRect(x-r,y-r,r*2,r*2)
  ctx.fillStyle='#fffde8'
  ctx.beginPath()
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,d=i%2?r*.08:r*.74
    ctx.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d)
  }
  ctx.fill()
}
