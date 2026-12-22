import MiniSearch from 'minisearch'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {performance} from 'node:perf_hooks'
const opts={fields:['text']}, results={}
for(const source of ['engDRA','eng-Brenton','eng-webbe']){
 const [rows]=JSON.parse(readFileSync(source+'.local.json'))
 const books=new Map(), docs=[]
 for(const [book,chapter,label,bcv,text] of rows){
  if(!text)continue
  if(!books.has(book))books.set(book,[])
  let doc={id:docs.length,text}
  docs.push(doc);books.get(book).push(doc)
 }
 function build(records){
  let index=new MiniSearch(opts)
  index.addAll(records)
  return JSON.stringify(index)
 }
 const sizes=[...books.values()].map(r=>gzipSync(build(r)).length).sort((a,b)=>a-b)
 const json=build(docs), gz=gzipSync(json).length;global.gc()
 writeFileSync(source+'.index.json',json);writeFileSync(source+'.GEN.index.json',build(books.get('GEN')))
 let start=performance.now()
 const search=MiniSearch.loadJSON(json,opts)
 const loadMs=performance.now()-start
 global.gc()

 const queries=['mercy','Jerusalem','angel','have mercy','earth','Moses','king','wisdom','bread','light']
 let timings=[],num=0
 for(let i=0;i<100;i++){
  start=performance.now()
  const found=search.search(queries[i%queries.length],{combineWith:'AND'})
  timings.push(performance.now()-start);num+=found.length
 }
 timings.sort((a,b)=>a-b)
 const hits=search.search('have mercy',{combineWith:'AND'})
 results[source]={documents:docs.length,wholeIndexGzip:gz,allBookIndexesGzip:sizes.reduce((a,b)=>a+b,0),medianBookGzip:sizes[Math.floor((sizes.length-1)/2)],largestBookGzip:sizes.at(-1),loadMs,queryP95ms:timings[94],totalHits:num,haveMercyAND:hits.length,haveMercyLiteral:hits.filter(h=>/\bhave mercy\b/i.test(docs[h.id].text)).length}
}
console.log(JSON.stringify({node:process.version,results},null,2))
