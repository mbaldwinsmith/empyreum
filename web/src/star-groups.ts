import {position} from './cosmos'
import type {Facet} from './clusters'

export type Island={key:string,name:string,ids:string[],colour:string}
const colours=['#95d9ff','#ffe19b','#cbb7ff','#94e7cd','#ffb7aa','#b2bcff']
const axes=['Author','Theme','Feast','Reading','Book','Work','Collection','Source','Edition','Rite','Word','Match']
type RecordTags={id:string,tags:Facet[]}

// A star has one physical home, even if multiple passages qualify it for
// different filters. Prefer the first shared value on the requested axis.
export function partition(records:RecordTags[],axis:string){
  const byKey=new Map<string,string[]>()
  const counts=new Map<string,number>()
  for(const {id,tags} of records){
    const keys=new Set(tags.filter(([a,v])=>v&&(!axis||axis===a)).map(([a,v])=>a+' · '+v))
    const ordered=[...keys].sort((a,b)=>axes.indexOf(a.split(' · ')[0]!)-axes.indexOf(b.split(' · ')[0]!))
    byKey.set(id,ordered)
  }
  for(const keys of byKey.values())for(const k of keys)counts.set(k,(counts.get(k)??0)+1)
  const groups=new Map<string,string[]>()
  for(const [id,keys] of byKey){
    const key=keys.find(k=>counts.get(k)!>1&&counts.get(k)!<byKey.size)??''
    if(!groups.has(key))groups.set(key,[])
    groups.get(key)!.push(id)
  }
  const rest:string[]=[]
  for(const [key,ids] of groups)if(!key||ids.length===1){rest.push(...ids);groups.delete(key)}
  if(rest.length)groups.set('',rest)
  return [...groups].sort((a,b)=>b[1].length-a[1].length).map(([key,ids],i)=>({
    key,name:key?key.slice(key.indexOf(' · ')+3):'Other links',ids,colour:colours[i%colours.length]!
  }))
}

export function groupLayout(centre:string,groups:Island[],directory:string[]){
  const slots=new Map<string,ReturnType<typeof position>>([[centre,[0,0,0]]])
  // Keep a clear centre. Large directories get more than one orbit.
  const rings=Math.ceil((Math.sqrt(1+groups.length)-1)/2)
  let start=0
  for(let row=1;row<=rings;row++){
    const stop=Math.round(groups.length*row*(row+1)/(rings*(rings+1)))
    const radius=rings===1?.71:.31+.59*row/rings
    const gap=Math.min(.31/rings,.77*radius*Math.sin(Math.PI/Math.max(2,stop-start)))
    for(let i=start;i<stop;i++){
      const group=groups[i]!,angle=2*Math.PI*(i-start)/(stop-start)+Math.PI/2+(row-1)*.39
      const spread=gap*Math.min(1,.49+Math.sqrt(group.ids.length)*.12)
      group.ids.forEach((id,j)=>{
        const a=angle+j*Math.PI*(3-Math.sqrt(5))
        const r=group.ids.length===1?0:spread*Math.sqrt((j+.5)/group.ids.length)
        slots.set(id,[radius*Math.cos(angle)+r*Math.cos(a),radius*Math.sin(angle)+r*Math.sin(a),position(id)[2]*.09])
      })
    }
    start=stop
  }
  const others=directory.filter(id=>!slots.has(id))
  others.forEach((id,i)=>{
    const a=i*2.39996,r=1.07+.19*(i+.5)/others.length
    slots.set(id,[r*Math.cos(a),r*Math.sin(a),-.26])
  })
  return (id:string)=>slots.get(id)??position(id)
}

export function arrangement(records:RecordTags[],refresh:()=>void,requested?:string){
  const menu=document.getElementById('arrange') as HTMLSelectElement
  const saved=requested??menu.value
  const layouts=new Map<string,Island[]>()
  let best:Island[]=[],score=-Infinity
  for(const axis of axes){
    if(!records.some(r=>r.tags.some(([a,v])=>a===axis&&v)))continue
    const groups=partition(records,axis)
    if(groups.length<2)continue
    layouts.set(axis,groups)
    // Favour balanced groups and broad coverage over a long tail of tiny
    // groups. Unmatched readings remain on the map under Other links.
    const quality=1-groups.reduce((n,g)=>n+(g.ids.length/records.length)**2+(!g.key?g.ids.length/records.length:0),0)
      -.045*Math.max(0,groups.length-7)+(['Book','Author','Theme','Reading'].includes(axis)?.3:0)
    if(quality>score){best=groups;score=quality}
  }
  const choices=[...layouts.keys()]
  menu.replaceChildren(new Option('Group by · Auto · '+(best.find(g=>g.key)?.key.split(' · ')[0]??'Group by'),''),...choices.map(a=>new Option('Group by · '+(a==='Reading'?'Typology & reading type':a),a)))
  if(choices.includes(saved))menu.value=saved
  menu.hidden=choices.length===0
  menu.onchange=refresh
  return layouts.get(menu.value)??best
}

// On a narrow sky, spread the groups around the hub in staggered rows.
// Leave a gap between rows for their names, including at 320 CSS pixels.
export function portraitGroups(groups:Island[]){
  const slots=new Map<string,ReturnType<typeof position>>()
  const many=groups.length>8
  const seats=many?[
    [-1,1],[1,1],[0,-1],[-1,-1],[1,-1],[-1,0],[1,0],
    [0,2],[0,-2],[-1,2],[1,2],[-1,-2],[1,-2],[0,1]
  ]:[
    [0,1],[-1,1],[1,1],[0,-1],[-1,0],[1,0],[-1,-1],[1,-1]
  ]
  groups.forEach((g,i)=>{
    const [x,y]=seats[i]!
    const spread=Math.min(1,.45+.11*Math.sqrt(g.ids.length))
    // Alternate star rows and caption rows, keeping the centre free.
    const cy=many?[-1.105,-.63,.105,.415,.865][y!+2]!:y!*.82
    g.ids.forEach((id,j)=>{
      const a=j*Math.PI*(3-Math.sqrt(5))+i
      const r=g.ids.length===1?0:spread*Math.sqrt((j+.5)/g.ids.length)
      slots.set(id,[x!*.83+r*.245*Math.cos(a),cy+r*(many?.106:.216)*Math.sin(a),position(id)[2]*.04])
    })
  })
  return slots
}
