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
    const noise=()=>rand()+rand()+rand()+rand()-2
    const size=Math.min(w,h)
    // Layer ridged value noise along two logarithmic arms. Generate once at
    // resize, with a subdued core so small stars remain distinct above it.
    const cloud=document.createElement('canvas')
    cloud.width=Math.min(880,Math.round(w));cloud.height=Math.min(880,Math.round(h))
    const paint=cloud.getContext('2d')!
    const buffer=paint.createImageData(cloud.width,cloud.height)
    const table=Float32Array.from({length:65536},rand)
    const sample=(x:number,y:number)=>{
      const u=Math.floor(x),v=Math.floor(y)
      const a=x-u,b=y-v,k=a*a*(3-2*a),l=b*b*(3-2*b)
      const i=(u+v*313)&65535
      return (table[i]!*(1-k)+table[(i+1)&65535]!*k)*(1-l)+
        (table[(i+313)&65535]!*(1-k)+table[(i+314)&65535]!*k)*l
    }
    for(let j=0;j<cloud.height;j++)for(let i=0;i<cloud.width;i++){
      const x=(i/cloud.width-.5)*w/size,y=(j/cloud.height-.48)*h/size
      const u=x*.92-y*.39,v=x*.39+y*.92
      const r=Math.hypot(u,v*1.6),theta=Math.atan2(v*1.6,u)
      let fog=0
      for(let k=0;k<7;k++)fog+=(sample(5*x*2**k,5*y*2**k)-.5)*.67**k
      const arm=Math.cos(2*theta+8*Math.log(1+3*r)+fog*2)
      const dust=Math.exp(-r*2.7)*(.65+.35*arm)*Math.max(.03,.64+fog)**2
      const core=Math.exp(-r*12)*(.6+fog*.48)
      const p=(j*cloud.width+i)*4
      buffer.data[p]=5+44*dust+70*core
      buffer.data[p+1]=9+51*dust+49*core
      buffer.data[p+2]=24+102*dust+45*core
      buffer.data[p+3]=255
    }
    paint.putImageData(buffer,0,0)
    ctx.drawImage(cloud,0,0,w,h)
    ctx.globalCompositeOperation='lighter'
    for(let i=0;i<w*h/19;i++){
      const r=rand()**.8*.78,a=-4*Math.log(1+r*3)+Math.PI*(i%2)+noise()*.32
      const u=r*Math.cos(a),v=r*Math.sin(a)*.63
      ctx.globalAlpha=rand()**3*.58
      ctx.fillStyle=i%5?'#97b8f5':'#ffe8b5'
      ctx.fillRect(w*.5+size*(u*.92+v*.39),h*.48+size*(v*.92-u*.39),.85,.85)
    }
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
