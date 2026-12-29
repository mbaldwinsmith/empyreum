import { expect, it } from 'vitest'
import { included } from '../src/guide'
import { matching, readingStyle } from '../src/layers'

it('combines witness filters and keeps conflicting filters empty',()=>{
  const card=['fathers','Augustine','Tractate','Latin Fathers','Commentary'] as const
  expect(included([...card],['Augustine','','Latin Fathers'])).toBe(true)
  expect(included([...card],['Augustine','Tractate','Greek Fathers'])).toBe(false)
})

it('keeps searches in their layer and finds both wording and addresses',()=>{
  const item={id:'a',kind:'persons' as const,layer:'figures',label:'Example',
    refs:[{label:'Another 1:1',detail:'Literal wording',credit:'Edition',hash:'#reading'}]}
  for (const q of [' EXAMPLE ','Another 1:1','wording']) expect(matching([item],'figures',q)).toEqual([item])
  expect(matching([item],'phrases','Example')).toEqual([])
  expect(matching([item],'figures','absent')).toEqual([])
})

it('finds external patristic reflections without inventing a figure or paragraph',()=>{
  const connection={id:'a',title:'Example',revision:'a',claim:'Claim',citation:'A witness',
    category:'Allusion',kind:'fathers' as const,group:'Study',source:'https://example.org',
    passages:[],see:[],words:[],reflection:'A question?'}
  const item={id:'a',kind:connection.kind,layer:'connections',label:'Example',refs:[],connection}
  for(const layer of ['fathers','tradition','connections'])
    expect(matching([item],layer,'witness')).toEqual([item])
  for(const layer of ['figures','worship'])
    expect(matching([item],layer,'witness')).toEqual([])
  expect(matching([{...item,connection:{...connection,reflection:''}}],'fathers','')).toEqual([])
})

it('places named guides in Figures and keeps editorial paths separate',()=>{
  const c={id:'a',title:'St Bede',revision:'a',claim:'Guide',citation:'Source',category:'Guide',
    kind:'collection' as const,group:'Writers',source:'',passages:[],see:[],words:[]}
  const writer={id:c.id,kind:c.kind,layer:'connections',label:c.title,refs:[],connection:{...c,sky:'writer' as const}}
  const path={...writer,id:'b',label:'Song',connection:{...c,id:'b',pathway:true,sky:'thread' as const}}
  for(const layer of ['figures','writers'])expect(matching([path,writer],layer,'Saint Bede')).toEqual([writer])
  expect(matching([path,writer],'paths','')).toEqual([path])
  expect(matching([path,writer],'fathers','')).toEqual([])
  const styles=['Direct citation','Allusion','Commentary','Editorial pairing'].map(category=>readingStyle({...c,category}))
  expect(new Set(styles.map(s=>s.mark)).size).toBe(4)
})

it('keeps the centre clear and preserves the order of small constellations',async()=>{
  const {writerLayout}=await import('../src/figure-sky')
  for(let n=1;n<=10;n++){
    const links=Array.from({length:n},(_,i)=>String(i))
    const locate=writerLayout('centre',links)
    expect(locate('centre')).toEqual([0,0,0])
    const points=links.map(locate)
    expect(new Set(points.map(p=>p.slice(0,2).join(','))).size).toBe(n)
    expect(points.every(([,y])=>Math.abs(y)>.4)).toBe(true)
    expect(points.filter(([,y])=>y>0).length).toBe(Math.ceil(n/2))
  }
})
