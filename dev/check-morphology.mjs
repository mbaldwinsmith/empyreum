// Run with the project's Node 24 against the packaged site.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {parseHebrew} from '../web/src/morphology.ts'

const read=path=>JSON.parse(readFileSync(join(process.argv[2],'words',path),'utf8'))
const edition=read('index.json').editions.find(e=>e.source.id==='oshb')
const codes=new Set()
let rows=0, citations=0
for(const [i] of edition.books.entries()){
  for(const line of read('oshb/b'+i+'.json')){
    for(const token of line){
      if(typeof token==='string')continue
      for(const [lemma,code] of token[4]){
        assert.ok(parseHebrew(code),code)
        codes.add(code)
        rows++
        if(lemma.split('/').some(s=>/^\d{1,4}( [a-z])?$/.test(s)))citations++
      }
    }
  }
}
assert.equal(rows,306785)
assert.equal(codes.size,3464)
console.log({rows,codes:codes.size,citations})
