import type {Address} from './verse-field'

// Display families, not a new canon or an attribution of authorship.
// The last two coordinates seed the overall composition before packing.
const families:[string,string,string,number,number][]=[
  ['Pentateuch','#ffd198','GEN EXO LEV NUM DEU',-.54,-.68],
  ['History','#8ec6ff','JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST ESG TOB JDT 1MA 2MA 3MA 4MA 1ES 2ES',.39,-.62],
  ['Wisdom & Poetry','#d5afff','JOB PSA PS2 PRO ECC SNG WIS SIR MAN',-.59,-.01],
  ['Major Prophets','#ffac9f','ISA JER LAM BAR LJE EZK DAN DAG BEL SUS',.07,.01],
  ['Minor Prophets','#84e6de','HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL',.79,-.08],
  ['Gospels','#ffe89e','MAT MRK LUK JHN',-.60,.64],
  ['Acts','#9ee4ff','ACT',-.24,.42],
  ['Pauline Epistles','#a7b6ff','ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB',.15,.69],
  ['Catholic Epistles','#95ebbf','JAS 1PE 2PE 1JN 2JN 3JN JUD',.78,.31],
  ['Revelation','#ffabc9','REV',.7,.79],
  ['Other writings','#d1daef','',-.86,.65]
]
const codes=new Map(families.flatMap((f,i)=>f[2].split(' ').map(code=>[code,i] as const)))
export function family(code:string){return codes.get(code)??families.length-1}
type Disc={x:number,y:number,r:number}
export type Cluster=Disc & {name:string,colour:string,ids:number[],region:number}
const turn=Math.PI*(3-Math.sqrt(5))

// Place each disc against a neighbour, testing clear space around the centre.
// Use the same scale for every book, so its area tracks its indexed text count.
function pack(items:Disc[],phase:number){
  const placed:Disc[]=[]
  for(const item of [...items].sort((a,b)=>b.r-a.r)){
    let best=Infinity
    for(const d of placed)for(let k=0;k<24;k++){
      const a=phase+k*Math.PI/12,r=(d.r+item.r)*1.045
      const x=d.x+r*Math.cos(a),y=d.y+r*Math.sin(a)
      const score=x*x+y*y
      if(score>=best||placed.some(b=>(x-b.x)**2+(y-b.y)**2<(b.r+item.r)**2))continue
      item.x=x;item.y=y;best=score
    }
    placed.push(item)
  }
  const mid=(k:'x'|'y')=>(Math.min(...items.map(d=>d[k]-d.r))+Math.max(...items.map(d=>d[k]+d.r)))/2
  const x=mid('x'),y=mid('y')
  for(const d of items){d.x-=x;d.y-=y}
  return Math.max(...items.map(d=>Math.hypot(d.x,d.y)+d.r))
}

export function galaxy(books:{code:string,name:string}[],groups:number[][][],places:Address[]){
  const xyz=new Float32Array(places.length*3)
  const colours=new Uint8Array(places.length*3)
  const volumes:Cluster[]=books.map(({name,code},b)=>{
    const region=family(code),ids=groups[b]!.flat()
    return {name,region,ids,colour:families[region]![1],x:0,y:0,r:Math.sqrt(ids.length)}
  })
  const regions:Cluster[]=[]
  for(const [region,[name,colour,,x,y]] of families.entries()){
    const members=volumes.filter(v=>v.region===region&&v.r)
    if(!members.length)continue
    const r=pack(members,region*turn)
    regions.push({region,name,colour,ids:members.flatMap(m=>m.ids),x:x*240,y:y*240,r})
  }
  // Let large regions push apart without disturbing the smaller editions.
  for(let n=0;n<60;n++)for(const [i,a] of regions.entries())for(const b of regions.slice(i+1)){
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
    const shift=((a.r+b.r)*1.04+9-d)/(2*d)
    if(shift>0){a.x-=dx*shift;a.y-=dy*shift;b.x+=dx*shift;b.y+=dy*shift}
  }
  const mid=(k:'x'|'y')=>(Math.min(...regions.map(d=>d[k]-d.r))+Math.max(...regions.map(d=>d[k]+d.r)))/2
  const x=mid('x'),y=mid('y')
  const scale=.97/Math.max(...regions.map(d=>Math.max(Math.abs(d.x-x),Math.abs(d.y-y))+d.r))
  for(const d of regions){d.x=(d.x-x)*scale;d.y=(d.y-y)*scale;d.r*=scale}
  const chapters:Cluster[]=[]
  for(const [b,book] of volumes.entries()){
    if(!book.r)continue
    const {colour,region}=book
    const parent=regions.find(d=>d.region===region)!
    book.x=parent.x+book.x*scale;book.y=parent.y+book.y*scale;book.r*=scale
    const rgb=[1,3,5].map(i=>parseInt(colour.slice(i,i+2),16))
    const parts=groups[b]!.filter(c=>c.length).map(ids=>({x:0,y:0,r:Math.sqrt(ids.length),ids,region,colour,name:book.name}))
    const unit=book.r/pack(parts,b*turn)
    for(const [c,chapter] of parts.entries()){
      chapter.x=book.x+chapter.x*unit;chapter.y=book.y+chapter.y*unit;chapter.r*=unit
      chapters.push(chapter)
      const {ids}=chapter
      ids.forEach((id,j)=>{
        const f=(j+.4)/ids.length,a=(b+c+j)*turn+2*f,r=.96*chapter.r*Math.sqrt(f)
        const u=chapter.x+r*Math.cos(a),v=chapter.y+r*Math.sin(a)
        xyz.set([u,v,.14*Math.sin(3*u+v)*Math.cos(4*v)+.35*r*Math.sin(3*a)],3*id)
        colours.set(rgb,3*id)
      })
    }
  }
  return {xyz,colours,regions,volumes,chapters}
}
