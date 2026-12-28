import { Matrix4, Vector3, type BufferGeometry, type Group, type PerspectiveCamera } from 'three'

// Rasterise the same perspective scene on devices where WebGL is disabled.
// Selection, links, camera controls and depth all come from the Three.js scene.
export function software(canvas:HTMLCanvasElement) {
  const ctx=canvas.getContext('2d')
  if (!ctx) throw Error('Drawing surface unavailable')
  const sprite=document.createElement('canvas')
  sprite.width=sprite.height=96
  const pen=sprite.getContext('2d')!
  const glow=pen.createRadialGradient(48,48,0,48,48,48)
  glow.addColorStop(0,'white')
  glow.addColorStop(.1,'#f6f4ec')
  glow.addColorStop(.16,'#98c7ff99')
  glow.addColorStop(.4,'#669bfe3b')
  glow.addColorStop(1,'#5086ff00')
  pen.fillStyle=glow
  pen.fillRect(0,0,96,96)
  pen.fillStyle='#fff9'
  pen.fill(new Path2D('M48 12 L50 46 L84 48 L50 50 L48 84 L46 50 L12 48 L46 46Z'))

  const view=new Matrix4(), point=new Vector3()
  return (camera:PerspectiveCamera,field:Group,dust:BufferGeometry,rails:BufferGeometry,links:BufferGeometry,gold:BufferGeometry,stars:BufferGeometry,figure:boolean)=>{
    camera.updateMatrixWorld()
    field.updateMatrixWorld()
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(field.matrixWorld)
    const {width,height}=canvas
    const pixel=width/canvas.clientWidth
    ctx.globalAlpha=1
    ctx.clearRect(0,0,width,height)
    ctx.globalCompositeOperation='lighter'
    function project(geometry:BufferGeometry,i:number) {
      point.fromBufferAttribute(geometry.getAttribute('position'),i).applyMatrix4(view)
      point.x=(1+point.x)*width/2
      point.y=(1-point.y)*height/2
      return Math.abs(point.z)<1
    }
    const tones=['#adcfff43','#f2cd8c5c','#88acdc45','#86aeef37']
    // Thin the decorative cloud, keeping every navigable star and reference.
    for (let i=0;i<Math.min(dust.drawRange.count,dust.getAttribute('position').count);i+=2) {
      if (!project(dust,i) || point.x<0 || point.x>width || point.y<0 || point.y>height) continue
      ctx.fillStyle=tones[(i/2)%4]!
      const size=pixel*(i%7===0?1.6:.85)
      ctx.fillRect(point.x,point.y,size,size)
    }
    for (const lines of [rails,links,gold]) {
      ctx.strokeStyle=lines===rails?'#97bff254':lines===gold?'#ffcd71':figure?'#bbd2ec72':'#bbd2ece0'
      ctx.lineWidth=lines===gold?1.6*pixel:pixel
      ctx.beginPath()
      for (let i=0;i<lines.getAttribute('position').count;i+=2) {
        if (!project(lines,i)) continue
        ctx.moveTo(point.x,point.y)
        if (project(lines,i+1)) ctx.lineTo(point.x,point.y)
      }
      ctx.stroke()
    }
    const scale=rails.getAttribute('position').count?
      Math.max(.48,Math.min(1,canvas.clientWidth/510,canvas.clientHeight/390)):canvas.clientWidth<500?.78:1
    for (let i=0;i<stars.getAttribute('position').count;i++) {
      ctx.globalAlpha=stars.getAttribute("lightness")?.getX(i)??1
      if (!project(stars,i)) continue
      const depth=2*camera.near*camera.far/
        (camera.far+camera.near-point.z*(camera.far-camera.near))
      const size=pixel*40*scale*Math.max(.65,Math.min(1.4,3.45/depth))
      ctx.drawImage(sprite,point.x-size/2,point.y-size/2,size,size)
      const hue=stars.getAttribute('hue')
      if (hue && hue.getX(i)>=0) {
        ctx.fillStyle='rgb('+[hue.getX(i),hue.getY(i),hue.getZ(i)].map(n=>Math.round(n*255)).join(' ')+')'
        ctx.globalCompositeOperation='source-over'
        ctx.beginPath()
        ctx.arc(point.x,point.y,size*.09,0,2*Math.PI)
        ctx.fill()
        ctx.globalCompositeOperation='lighter'
      }
    }
  }
}
