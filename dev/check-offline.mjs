import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {save,state} from '../pipeline/empyreum/offline/library.mjs'

const raw='checked'
const pack={snapshot:'s1',size:raw.length,sha:createHash('sha256').update(raw).digest('hex')}
const cache=()=>({
  active:new Response('previous',{headers:{'X-Empyreum-Snapshot':'s1','X-Empyreum-Revision':'old'}}),
  async put(key,value){this.active=value}
})
test('commit only the verified page and recognise stale copies',async()=>{
  const store=cache()
  assert.equal(state(pack,store.active),'older')
  await save(pack,store,'key',new AbortController().signal,async()=>new Response(raw))
  assert.equal(state(pack,store.active),'saved')
  assert.equal(state({...pack,snapshot:'s2'},store.active),'superseded')
  assert.equal(await store.active.text(),raw)
  assert.equal(state(pack,undefined),'absent')
})
for (const kind of ['changed','short','interrupted','cancelled','quota','http']) {
  test(kind+' leaves the old page readable',async()=>{
    const store=cache(),control=new AbortController()
    if (kind==='quota') store.put=async()=>{throw new DOMException('full','QuotaExceededError')}
    const get=async()=>{
      if(kind==='cancelled') control.abort()
      if(kind==='interrupted') throw Error('offline')
      if(kind==='http') return new Response(raw,{status:503})
      return new Response(kind==='short'?'x':kind==='changed'?'changed':raw)
    }
    await assert.rejects(save(pack,store,'key',control.signal,get))
    assert.equal(await store.active.text(),'previous')
  })
}

import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

// Exercise the deployed event handlers without a live connection or browser.
const scope='https://example.org/empyreum/offline/'
const page=scope+'read-sample.html'
function worker(entry,extra={},request,store) {
  const template=readFileSync(new URL('../pipeline/empyreum/offline/worker.js',import.meta.url),'utf8')
  const listeners={}
  const source=template.replace('/*editions*/',JSON.stringify([{key:'sample',snapshot:'s1',...extra}]))
    .replace('/*shell*/',JSON.stringify('saved library'))
  runInNewContext(source,{
    URL,Response,
    self:{registration:{scope},addEventListener:(name,cb)=>{listeners[name]=cb}},
    caches:{open:async name=>{
      assert.equal(name,'empyreum:offline:v1:'+scope)
      return store??{match:async key=>key===page?entry:undefined}
    }},
    fetch:request??(async()=>{throw Error('disconnected')})
  })
  return (url,mode='navigate',method='GET')=>{
    let answer
    listeners.fetch({request:{url,mode,method},respondWith:response=>{answer=response}})
    return answer
  }
}
test('cold offline launch and reopening a saved deep link',async()=>{
  const store=cache()
  await save(pack,store,page,new AbortController().signal,async()=>new Response(raw))
  const visit=worker(store.active)
  assert.equal(await (await visit(scope)).text(),'saved library')
  assert.equal(await (await visit(scope+'index.html')).text(),'saved library')
  assert.equal(await (await visit(page+'#v1/edition:sample')).text(),raw)
})
test('deleted and superseded readers are unavailable',async()=>{
  assert.equal((await worker(undefined)(page)).status,404)
  const stale=new Response('old',{headers:{'X-Empyreum-Snapshot':'s0'}})
  assert.equal((await worker(stale)(page)).status,404)
})
test('ignore other navigation, private inputs and non-navigation requests',()=>{
  const visit=worker(undefined)
  for (const url of [scope+'notes.json',scope+'../',scope+'review.html'])
    assert.equal(visit(url),undefined)
  assert.equal(visit(page,'cors'),undefined)
  assert.equal(visit(page,'navigate','POST'),undefined)
})

test('a disconnected worker never serves a trail with a mismatched revision',async()=>{
  const old=new Response('withdrawn',{headers:{'X-Empyreum-Snapshot':'s1','X-Empyreum-Revision':'old'}})
  assert.equal((await worker(old,{trail:true,sha:'new'})(page)).status,404)
})
test('a withdrawn trail disappears on reconnect even if the worker update fails',async()=>{
  const store=cache()
  store.match=async()=>store.active
  store.delete=async()=>{store.active=null}
  await save(pack,store,page,new AbortController().signal,async()=>new Response(raw))
  const visit=worker(store.active,{trail:true,sha:pack.sha},async()=>Response.json({version:1,packs:{}}),store)
  assert.equal((await visit(page)).status,404)
  assert.equal(store.active,null)
  assert.equal((await visit(page)).status,404)
})

test('a retired saved link has an offline route back to the library',async()=>{
  const response=await worker(undefined)(scope+'read-unlisted.html')
  assert.equal(response.status,404)
  assert.match(await response.text(),/Open offline library/)
})

test('a listening journey uses its own file and never the song trail',async()=>{
  const store=cache()
  const request=async path=>{
    assert.equal(path,'./listening-sample.html')
    return new Response(raw)
  }
  const journey={...pack,key:'listening-sample',listening:true,trail:true}
  await save(journey,store,'key',new AbortController().signal,request)
  assert.equal(state(journey,store.active),'saved')
  await assert.rejects(save({...journey,key:'../other'},store,'key',new AbortController().signal,request),/Invalid journey/)
})
