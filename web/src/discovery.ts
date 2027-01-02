import {action, tag} from './guide'
import {readerURL} from './site'
import guides from './discovery.v1.json'
import QRCode from '../vendor/qr.js'
import './discovery.css'

export function startHere(panel: HTMLElement) {
  const intro=tag('div')
  intro.className='firstLight'
  intro.append(tag('p','Tap a star once to read beside the map. Tap it again to explore its connections. You can also choose a name from the list and select Read.'),
    tag('h3','Choose a guided reading'), tag('p','Each guide opens with a question and three steps. Use Back to return.'))
  guides.forEach((guide,i)=>{
    const link=tag('a')
    link.href='./explore/'+guide.slug+'/'
    link.append(tag('small',String(i+1).padStart(2,'0')),tag('strong',guide.title),tag('span',guide.question))
    intro.append(link)
  })
  panel.append(intro)
}

export function topicURL(layer:string,id:string,query:string) {
  const url=new URL(readerURL)
  url.searchParams.set('view',layer)
  if(id)url.searchParams.set('id',id)
  // Only the three source indexes require a query to reconstruct the result set.
  if(['citations','documents','writings'].includes(layer)&&query)
    url.searchParams.set('q',query.slice(0,300))
  return url
}

export function matrix(href:string) {
  // URL.href already percent-encodes non-ASCII characters. Four clear modules on every side.
  const code=new QRCode(0,0) // automatic version, level M
  code.addData(href)
  code.make()
  return code
}

function qrCanvas(href:string) {
  const qr=matrix(href), n=qr.getModuleCount()
  const canvas=tag('canvas'), scale=Math.ceil(640/(n+8))
  canvas.width=canvas.height=(n+8)*scale
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='white'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle='#091529'
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)
    if(qr.isDark(y,x))ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale)
  canvas.setAttribute('aria-label','QR code for the link above')
  return canvas
}

type Discovery={embed?:boolean,url:URL,title:string,credit:string,verse?:string|undefined,sky?:HTMLCanvasElement|undefined}

function lines(ctx:CanvasRenderingContext2D,text:string,width:number) {
  const rows:string[]=[]
  let line=''
  for(const word of text.split(/\s+/)){
    const next=line?line+' '+word:word
    if(ctx.measureText(next).width<=width){line=next;continue}
    if(line)rows.push(line)
    line=''
    for(const letter of word){
      if(ctx.measureText(line+letter).width>width){rows.push(line);line=''}
      line+=letter
    }
  }
  if(line)rows.push(line)
  return rows
}

function card({sky,verse,title,credit}:Discovery,qr:HTMLCanvasElement) {
  const canvas=tag('canvas')
  canvas.width=1200
  const ctx=canvas.getContext('2d')!
  const layout=(text:string,font:string,width:number)=>{
    ctx.font=font
    return lines(ctx,text,width)
  }
  const heading=layout(title,'56px Georgia',1040)
  const body=layout(verse??'','46px Georgia',1040)
  const credits=layout(credit,'28px sans-serif',785)
  const picture=sky?600:0
  canvas.height=Math.max(800,235+picture+heading.length*68+body.length*62+Math.max(275,credits.length*39+130))
  const night=ctx.createLinearGradient(0,0,0,canvas.height)
  night.addColorStop(0,'#132948')
  night.addColorStop(1,'#070f20')
  ctx.fillStyle=night
  ctx.fillRect(0,0,1200,canvas.height)
  ctx.fillStyle='#efcf8d'
  ctx.font='30px sans-serif'
  ctx.fillText('✦   E M P Y R E U M     /     B I B L E   V I S U A L I S E R',70,85)
  let y=180
  ctx.font='56px Georgia'
  ctx.fillStyle='#fff6de'
  for(const line of heading){ctx.fillText(line,70,y);y+=68}
  if(sky){
    const ratio=Math.min(1080/sky.width,picture/sky.height)
    ctx.drawImage(sky,(1200-sky.width*ratio)/2,y,sky.width*ratio,sky.height*ratio)
    y+=picture
  }
  ctx.font='46px Georgia'
  for(const line of body){ctx.fillText(line,70,y);y+=62}
  y+=25
  ctx.fillStyle='#71829d'
  ctx.fillRect(70,y,1060,2)
  ctx.fillStyle='#cad9ec'
  ctx.font='28px sans-serif'
  for(const line of credits){y+=39;ctx.fillText(line,70,y)}
  ctx.fillStyle='#efcf8d'
  ctx.fillText(new URL(readerURL).hostname,70,canvas.height-54)
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(qr,903,canvas.height-267,224,224)
  canvas.setAttribute('aria-label','Share card for '+title)
  return canvas
}

function save(canvas:HTMLCanvasElement,name:string){
  const link=tag('a')
  link.download='Empyreum-'+name+'.png'
  link.href=canvas.toDataURL('image/png')
  link.click()
}

export function share(panel:HTMLElement,item:Discovery) {
  const root=tag('div'), status=tag('p'), buttons=tag('div')
  root.className='discovery'
  status.role='status'
  const field=tag('input')
  field.readOnly=true
  field.setAttribute('aria-label','Public link')
  field.value=item.url.href
  const url=field.value
  buttons.append(action('Copy link',async()=>{
    try{await navigator.clipboard.writeText(url);status.textContent='Copied.'}
    catch{field.focus();field.select();status.textContent='Link selected. Use your device’s Copy command.'}
  }))
  if(typeof navigator.share==='function')buttons.append(action('Share…',async()=>{
    try{await navigator.share({title:item.title+' · Empyreum',url})}
    catch(error){if(!(error instanceof DOMException && error.name==='AbortError'))status.textContent='Use Copy link instead.'}
  }))
  root.append(tag('h3',item.title),field,buttons,status)
  if(item.url.searchParams.has('q'))root.append(tag('p','The public link includes your source search. Check the text before sharing.'))
  if(item.embed){
    const details=tag('details'), snippet=tag('textarea')
    const frame=tag('iframe')
    frame.title='Empyreum · '+item.title
    frame.src=url
    frame.referrerPolicy='no-referrer'
    frame.loading='lazy'
    frame.width='100%'
    frame.height='720'
    snippet.value=frame.outerHTML
    snippet.readOnly=true
    snippet.rows=4
    snippet.setAttribute('aria-label','Map embed code')
    snippet.onfocus=()=>snippet.select()
    details.append(tag('summary','Embed this map'),snippet)
    root.append(details)
  }
  panel.append(root)
  try {
    const qr=qrCanvas(url)
    buttons.append(action('Save QR code',()=>save(qr,'QR')))
    root.append(qr)
    const image=card(item,qr)
    buttons.append(action('Save image',()=>save(image,'discovery')))
    root.append(image)
  }catch{status.textContent='Image unavailable. You can still share the link.'}
}
