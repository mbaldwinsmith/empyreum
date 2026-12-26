import { expect, it } from 'vitest'
import { bookEvidence, bookGroups, citation, mask, neighbours, type Network, type Row } from '../src/network'
import { Reader } from '../src/reader'
import { books } from '../src/cosmos'
import { openLibrary } from '../src/library'
import data from '../../contracts/examples/study.json'

const r=new Reader(openLibrary(JSON.stringify(data)))
const net:Network={
  version:3, spans:{}, moves:[[],[]],cautions:[],publisher:{snapshot:"",extra:[],pairs:[]}, books:[['Sea','AAA'],['Sun','BBB']],snapshots:['other',r.edition.source.snapshot],hashes:[],
  pairs:[[0,1,2],[1,0,1],[0,0,1]],source:{credit:'',terms:'',snapshot:'',sha256:''},
  numbering:{credit:'',source:'',terms:''}
}
r.edition.books=['BBB','AAA'].map(code=>({code,name:code,aliases:[],
  chapters:['1','2'].map(label=>({label,verses:['1','2','3'].map(n=>({
    label:n,kind:'text',id:code+label+n,text:'reading'
  }))}))}))
const row:Row=[2,-2,2,0,1,2,1,1,2,2,2]
const rows:Row[]=[row,[3,99,1,0,1,2,1,1,1,1,1],[4,0,2,1,1,3,0,1,2,1,2],[5,3,2,0,1,2,0,1,1,1,3]]

it('counts original source rows once per book with direction and intra-book evidence',()=>{
  const graph=books('ed',[['BBB','Sun'],['AAA','Sea']],0)
  const result=bookGroups(net,0,graph.stars,'ed','both')
  expect(result.map(g=>[g.star.label,g.out,g.into])).toEqual([['Sun',2,1],['Sea',1,0]])
  expect(bookEvidence(rows,result[0]!)).toEqual(rows.slice(0,3))
  const incoming=bookGroups(net,0,graph.stars,'ed','in')
  expect(incoming.flatMap(g=>bookEvidence(rows,g)).map(r=>r[0])).toEqual([5,4])
  expect(bookGroups(net,0,books('ed',[['AAA','Sea']],0).stars,'ed','both')).toHaveLength(1)
})

it('keeps range identity across chapters, folds reciprocals and excludes other revisions',()=>{
  r.go({edition:0,book:1,chapter:0,verse:1})
  expect(citation(net,row)).toBe('Sea.1.2 → Sun.1.2–Sun.2.2')
  expect(mask(net,'unknown')).toBe(0)
  const links=neighbours(net,0,rows,r,1,'both')
  expect(links.map(g=>[g.star.label,g.rows.map(x=>x[0])])).toEqual([
    ['BBB 1',[2,4]],['AAA 1',[5]],['BBB 2',[2]]
  ])
  expect(neighbours(net,0,rows,r,2,'out').filter(g=>g.other===1).map(g=>g.star.id))
    .toEqual(['BBB12','BBB13','BBB21','BBB22'])
  r.go({edition:0,book:0,chapter:1,verse:0})
  expect(neighbours(net,1,rows,r,2,'in')[0]!.rows).toEqual([row])
  expect(neighbours(net,1,rows,r,2,'out')).toEqual([])
  r.go({edition:0,book:0,chapter:1,verse:2})
  expect(neighbours(net,1,rows,r,2,'in')).toEqual([])
})

it('projects both ends before looking up a star and keeps the source row for corrections',()=>{
  const other:Network={...net,moves:[[],[[0,1,2,2,2,3],[1,1,2,3,2,1]]]}
  const citationRow:Row=[7,9,2,0,1,2,1,1,2,1,3]
  const reader=new Reader(r.editions,{edition:0,book:1,chapter:1,verse:2})
  expect(neighbours(other,0,[citationRow],reader,2,'out').map(g=>g.star.id)).toEqual(['BBB21','BBB22'])
  reader.go({edition:0,book:0,chapter:1,verse:1})
  const back=neighbours(other,1,[citationRow],reader,2,'in')
  expect(back[0]!.star.id).toBe('AAA23')
  expect(citation(other,back[0]!.rows[0]!)).toBe('Sea.1.2 → Sun.1.2–Sun.1.3')
  reader.go({edition:0,book:0,chapter:0,verse:1})
  expect(neighbours(other,1,[citationRow],reader,2,'in')).toEqual([])
})

it('retains a cross-book source citation from either part and indexes the far book',()=>{
  const first:Row=[8,1,2,0,1,1,0,2,3,2,3]
  const last:Row=[8,1,2,0,1,1,1,1,1,1,2]
  const cross:Network={...net,spans:{8:[first,last]}}
  for (const part of [first,last]) expect(citation(cross,part)).toBe('Sea.1.1 → Sea.2.3–Sun.1.2')
  const reader=new Reader(r.editions,{edition:0,book:0,chapter:0,verse:1})
  expect(neighbours(cross,1,[last],reader,2,'in')[0]!.star.id).toBe('AAA11')
  reader.go({edition:0,book:1,chapter:0,verse:0})
  expect(neighbours(cross,0,[first,last],reader,2,'out').map(g=>g.star.id)).toEqual(['AAA23','BBB11','BBB12'])
})
