import type {Address} from './verse-field'
import regions from './galaxy-regions.v1.json'

// Display families are independent of canon order and author attribution.
const families=regions as [string,string,string][]
const codes=new Map(families.flatMap((f,i)=>f[2].split(' ').map(code=>[code,i] as const)))
export function family(code:string){return codes.get(code)??families.length-1}
export type Cluster={name:string,colour:string,ids:number[],region:number,anchor:number}
type Point={x:number,y:number,z:number}

// Generate a continuous ribbon before assigning any text. Neither the number
// of chapters nor a change of book should punch a gap in the star field.
function spiral(count:number,side:number){
  let seed=431+side
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const noise=()=>random()+random()+random()+random()-2
  return Array.from({length:count},(_,i)=>{
    const t=(i+random())/count
    const r=.98*(.74*t+.26*(1-Math.sqrt(1-t)))
    const wind=5.3*Math.log(1+3*r)
    const spread=Math.tanh(noise()*(.42+.55*random()**4+1.12*Math.exp(-11*r)))*1.22
    const angle=7.28+side*Math.PI-wind+spread+.05*Math.sin(16*wind)
    const u=r*Math.cos(angle),v=r*Math.sin(angle)
    return {x:.92*u+.30*v,y:-.39*u+.71*v,
      z:.55*v+noise()*(.025+.13*Math.exp(-10*r))}
  })
}

// Split the sky at whole book and chapter boundaries. Each child receives
// one contiguous patch even where the arm curves across the horizontal.
function distribute(points:Point[],groups:Cluster[],place:(group:Cluster,stars:Point[])=>void){
  if(groups.length===1){
    place(groups[0]!,points)
    return
  }
  let cut=1,n=groups[0]!.ids.length
  while(cut<groups.length-1&&2*n+groups[cut]!.ids.length<points.length){
    n+=groups[cut++]!.ids.length
  }
  let top=Infinity,bottom=-Infinity,left=Infinity,right=-Infinity
  for(const p of points){
    top=Math.min(top,p.y);bottom=Math.max(bottom,p.y)
    left=Math.min(left,p.x);right=Math.max(right,p.x)
  }
  const axis=right-left>bottom-top?'x':'y'
  points.sort((a,b)=>a[axis]-b[axis])
  distribute(points.slice(0,n),groups.slice(0,cut),place)
  distribute(points.slice(n),groups.slice(cut),place)
}

export function galaxy(books:{code:string,name:string}[],groups:number[][][],places:Address[]){
  const xyz=new Float32Array(places.length*3)
  const colours=new Uint8Array(places.length*3)
  const chapters:Cluster[]=[]
  const parts=new Map<Cluster,Cluster[]>()
  const volumes=books.map(({name,code},b)=>{
    const region=family(code),colour=families[region]![1]
    const rgb=[1,3,5].map(i=>parseInt(colour.slice(i,i+2),16))
    const sections:Cluster[]=[]
    for(const ids of groups[b]!)if(ids.length){
      sections.push({ids,region,colour,name,anchor:ids[0]!})
      for(const id of ids)colours.set(rgb,3*id)
    }
    const volume={name,region,colour,ids:groups[b]!.flat(),anchor:-1}
    chapters.push(...sections)
    parts.set(volume,sections)
    return volume
  })
  const regions:Cluster[]=[]
  for(const [region,[name,colour]] of families.entries()){
    const ids=volumes.filter(v=>v.region===region).flatMap(v=>v.ids)
    if(ids.length)regions.push({region,name,colour,ids,anchor:-1})
  }
  const arms=[{size:0,groups:[] as Cluster[]},{size:0,groups:[] as Cluster[]}]
  for(const group of [...regions].sort((a,b)=>b.ids.length-a.ids.length)){
    const arm=arms[0]!.size<=arms[1]!.size?arms[0]!:arms[1]!
    arm.groups.push(group)
    arm.size+=group.ids.length
  }
  for(const [side,arm] of arms.entries()){
    const stars=spiral(arm.size,side)
    let start=0
    for(const group of arm.groups){
      const end=start+group.ids.length
      const members=volumes.filter(v=>v.region===group.region&&v.ids.length)
      distribute(stars.slice(start,end),members,(book,patch)=>{
        distribute(patch,parts.get(book)!,(chapter,points)=>{
          // Start near the middle of the patch so zooming towards the
          // first verse keeps its neighbours in view.
          const mid=Math.floor(points.length/2)
          points.forEach(({x,y,z},i)=>xyz.set([x,y,z],3*chapter.ids[(i+mid)%points.length]!))
        })
      })
      start=end
    }
  }
  // The bounding box of a curved arc can land in an empty lane. Attach its
  // leader to a real member close to the centroid instead.
  for(const group of [...regions,...volumes,...chapters]){
    if(!group.ids.length)continue
    let x=0,y=0,best=Infinity
    for(const id of group.ids){x+=xyz[id*3]!;y+=xyz[id*3+1]!}
    x/=group.ids.length;y/=group.ids.length
    for(const id of group.ids){
      const d=(xyz[id*3]!-x)**2+(xyz[id*3+1]!-y)**2
      if(d<best){group.anchor=id;best=d}
    }
  }
  return {xyz,colours,regions,volumes,chapters}
}
