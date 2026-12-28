import type {Place} from './reader'

// A point is one text segment in the verified index. Preserve printed bridges
// and original offsets, including gaps left by publisher notes.
type Book={chapters:{verses:{kind?:string}[]}[]}
export type Address=Place & {verse:number}
export function addresses(books:Book[],edition:number) {
  const places:Address[]=[]
  const groups=books.map((book,b)=>book.chapters.map((chapter,c)=>{
    const indices:number[]=[]
    chapter.verses.forEach((line,verse)=>{
      if (line.kind==='publisher-note') return
      indices.push(places.length)
      places.push({edition,book:b,chapter:c,verse})
    })
    return indices
  }))
  return {places,groups}
}

// Pack books into a disc in edition order. Chapters are smaller clusters,
// with their verses on a spiral. Proximity is layout only, never evidence.
export function positions(groups:number[][][],count:number) {
  const xyz=new Float32Array(count*3)
  const angle=Math.PI*(3-Math.sqrt(5))
  const unit=.85/Math.sqrt(groups.length)
  groups.forEach((book,b)=>{
    const a=b*angle,r=unit*Math.sqrt(b)
    const x=r*Math.cos(a), y=r*Math.sin(a), z=.22*Math.sin(3*a)*r
    const size=unit*.73/Math.sqrt(book.length)
    book.forEach((chapter,c)=>{
      const t=c*angle+a, d=size*Math.sqrt(c)
      const u=x+d*Math.cos(t), v=y+d*Math.sin(t), w=z+.4*d*Math.sin(2*t)
      chapter.forEach((index,i)=>{
        const f=(i+.5)/chapter.length
        const s=t+i*angle+2*f, q=.74*size*Math.sqrt(f)
        xyz[index*3]=u+q*Math.cos(s)
        xyz[index*3+1]=v+q*Math.sin(s)
        xyz[index*3+2]=w+.45*q*Math.cos(3*s)
      })
    })
  })
  return xyz
}

export function synthetic(count:number) {
  const groups:number[][][]=[]
  for (let i=0;i<count;i++) {
    if (i%500===0) groups.push([])
    if (i%25===0) groups.at(-1)!.push([])
    groups.at(-1)!.at(-1)!.push(i)
  }
  return positions(groups,count)
}

export type View={yaw:number,pitch:number,zoom:number,anchor:number,x?:number,y?:number}
export const overview=():View=>({yaw:0,pitch:0,zoom:1,anchor:-1})

// One flat pass per redraw, shared by picking and both rasterisers.
// No per-verse objects, DOM nodes or sorting on the animation path.
export function project(xyz:Float32Array,xy:Float32Array,view:View,width:number,height:number) {
  const {yaw,pitch,zoom,anchor}=view
  const cx=width/2+(view.x??0),cy=height/2+(view.y??0)
  const k=.48*Math.min(width,height)*zoom
  const a=Math.cos(yaw)*k,b=Math.sin(yaw)*k,c=Math.cos(pitch)*k,d=Math.sin(pitch)
  const u=anchor<0?0:xyz[3*anchor]!,v=anchor<0?0:xyz[3*anchor+1]!,w=anchor<0?0:xyz[3*anchor+2]!
  for(let i=0,j=0;i<xyz.length;i+=3,j+=2) {
    const x=xyz[i]!-u,y=xyz[i+1]!-v,z=xyz[i+2]!-w
    xy[j]=cx+x*a+z*b
    xy[j+1]=cy+y*c+d*(x*b-z*a)
  }
}

export function nearest(xy:Float32Array,x:number,y:number,radius:number) {
  let best=-1,limit=radius*radius
  for (let j=0;j<xy.length;j+=2) {
    const dx=xy[j]!-x,dy=xy[j+1]!-y,dist=dx*dx+dy*dy
    if (dist<limit) {limit=dist;best=j/2}
  }
  return best
}
