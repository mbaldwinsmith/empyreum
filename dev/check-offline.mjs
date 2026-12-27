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
