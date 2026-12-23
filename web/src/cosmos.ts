import { endpoint, reference } from './places'
import type { Place, Reader } from './reader'

export const subjects = {
  revelation: ['Divine persons and revelation','#FFD76A','✦'],
  scripture: ['Scripture','#F6F4EC','●'],
  persons: ['Saints and biblical people','#83B8FF','◆'],
  fathers: ['Patristic writings','#C4A0FF','■'],
  worship: ['Sacraments and liturgy','#FF788A','✚'],
  creation: ['Creation and places','#58DBAA','▲'],
  theme: ['Theological themes','#FF9E50','⬡']
} as const
export const styles = { citation:'solid', liturgy:'double', interpretation:'dashed' } as const
export type Star = { id:string, label:string, place:Place }
export type Edge = { from:string, to:string, kind:keyof typeof styles }

// Sample a disc by opaque identity. Adding a book or an edge cannot move another star.
export function position(id:string) {
  function seed(s:string) {
    let n=2166136261
    for (const c of s) n=Math.imul(n^c.charCodeAt(0),16777619)
    n=Math.imul(n^(n>>>16),0x7feb352d)
    return ((n^(n>>>15))>>>0)/4294967296
  }
  const angle=seed(id+'@')*2*Math.PI, radius=Math.sqrt(seed(id+'#'))
  return [200+180*radius*Math.cos(angle),112+96*radius*Math.sin(angle)] as const
}
export function sky(r:Reader, level:number) {
  const {edition,book,chapter}=r.place
  const stars=new Map<string,Star>(), edges:Edge[]=[]
  const add=(id:string,label:string,place:Place)=>stars.set(id,{id,label,place})
  let selected=''
  if (level===0) {
    r.edition.books.forEach((b,i)=>{
      const id=r.edition.source.id+'/'+b.code
      add(id,b.name,{edition,book:i,chapter:0,verse:null})
      if (i===book) selected=id
    })
  } else if (level===1) {
    r.book.chapters.forEach((c,i)=>{
      const id=c.verses[0]!.id
      add(id,r.book.name+' '+c.label,{edition,book,chapter:i,verse:null})
      if (i===chapter) selected=id
    })
  } else {
    selected=(r.selected??r.chapter.verses[0]!).id
    const local=new Set(r.chapter.verses.map(v=>v.id))
    const addVerse=(id:string)=>{
      if (stars.has(id)) return
      const place=endpoint(r,id)
      add(id,reference(r.editions,place),place)
    }
    local.forEach(addVerse)
    for (const ref of r.edition.references??[]) {
      for (const to of ref.targets) {
        if (!local.has(ref.origin)&&!local.has(to)) continue
        addVerse(ref.origin)
        addVerse(to)
        edges.push({from:ref.origin,to,kind:'citation'})
      }
    }
  }
  return {stars,edges,selected}
}

export function cosmos(panel:HTMLElement,r:Reader,follow:(p:Place)=>void) {
  const element=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{
    const e=document.createElement(tag)
    e.textContent=text
    return e
  }
  const scope=element('select')
  scope.setAttribute('aria-label','Map scale')
  scope.append(new Option('All books','0'),new Option(r.book.name+' · chapters','1'),
    new Option(r.book.name+' '+r.chapter.label+' · verses and references','2'))
  scope.selectedIndex=2
  const chart=element('div'), list=element('select'), go=element('button','Open reading')
  list.setAttribute('aria-label','Choose a star')
  const legend=element('details')
  legend.append(element('summary','Map key · all layers'))
  for (const [label,colour,shape] of Object.values(subjects)) {
    const line=element('div',shape+'  '+label)
    line.style.color=colour
    legend.append(line)
  }
  for (const [label,style] of Object.entries(styles)) {
    const key=element('div',label)
    const sample=element('span')
    sample.className='lineKey'
    sample.style.borderTopStyle=style
    key.prepend(sample)
    legend.append(key)
  }
  const note=element('p')
  const controls=element('div')
  controls.className='row'
  controls.append(list,go)
  chart.className='sky'
  const connected=element('div')
  connected.className='destinations'
  panel.append(scope,chart,controls,note,connected,legend)
  function draw() {
    const {stars,edges,selected}=sky(r,scope.selectedIndex)
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 400 224')
    svg.setAttribute('aria-hidden','true')
    for (const radius of [42,72,102]) {
      const guide=document.createElementNS(svg.namespaceURI!,'ellipse')
      guide.setAttribute('cx','200')
      guide.setAttribute('cy','112')
      guide.setAttribute('rx',String(radius*1.82))
      guide.setAttribute('ry',String(radius))
      svg.append(guide)
    }
    const points=new Map<string,SVGCircleElement>()
    for(const [id,star] of stars) {
      const point=document.createElementNS(svg.namespaceURI!,'circle') as SVGCircleElement
      const [x,y]=position(id)
      point.setAttribute('cx',String(x))
      point.setAttribute('cy',String(y))
      point.setAttribute('r','4.2')
      point.style.fill=subjects.scripture[1]
      const title=document.createElementNS(svg.namespaceURI!,'title')
      title.textContent=star.label
      point.append(title)
      point.onclick=()=>choose(id)
      points.set(id,point)
      svg.append(point)
    }
    list.replaceChildren(...Array.from(stars.values(),s=>new Option(s.label,s.id)))
    const lines=document.createElementNS(svg.namespaceURI!,'g')
    svg.prepend(lines)
    const label=element('div')
    label.setAttribute('role','status')
    function choose(id:string) {
      list.value=id
      for (const [sid,circle] of points) circle.classList.toggle('picked',sid===id)
      svg.append(points.get(id)!)
      const star=stars.get(id)!
      label.textContent=star.label
      go.onclick=()=>follow(star.place)
      lines.replaceChildren()
      connected.replaceChildren()
      for (const edge of edges) {
        if (edge.from!==id && edge.to!==id) continue
        const outgoing=edge.from===id, other=stars.get(outgoing?edge.to:edge.from)!
        const line=document.createElementNS(svg.namespaceURI!,'line')
        const [a,b]=position(id), [c,d]=position(other.id)
        for(const [name,value] of Object.entries({x1:a,y1:b,x2:c,y2:d})) line.setAttribute(name,String(value))
        line.setAttribute('class',styles[edge.kind])
        lines.append(line)
        const button=element('button',(outgoing?'Refers to ':'Referenced by ')+other.label)
        button.onclick=()=>follow(other.place)
        connected.append(button)
      }
      note.textContent=scope.selectedIndex===2
        ? connected.childElementCount+' publisher links here. Open the reading for source details.'
        : 'Select a star or choose from the list. Open the reading to explore it in detail.'
    }
    list.onchange=()=>choose(list.value)
    chart.replaceChildren(svg,label)
    choose(selected)
  }
  scope.onchange=draw
  draw()
}
