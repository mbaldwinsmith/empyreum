import {expect,it} from 'vitest'
import {starTaps} from '../src/cosmos'

function sky() {
  const taps=starTaps()
  const events:string[]=[]
  const pick=(id:string,mobile=true)=>taps.pick(id,mobile,()=>{
    // Selecting a star rebuilds its links synchronously.
    taps.reset()
    events.push('select '+id)
  },()=>events.push('open '+id))
  return {pick,events,reset:taps.reset}
}

it('requires a deliberate pair even for the initial or previously opened star',()=>{
  const {pick,events}=sky()
  pick('a')
  pick('a')
  pick('a')
  expect(events).toEqual(['select a','open a','select a'])
})

it('switching stars or refreshing the sky starts a new selection',()=>{
  const {pick,events,reset}=sky()
  pick('a')
  pick('b')
  pick('a')
  reset()
  pick('a')
  pick('a')
  expect(events).toEqual(['select a','select b','select a','select a','open a'])
})

it('keeps desktop activation immediate and clears any earlier tap',()=>{
  const {pick,events}=sky()
  pick('a')
  pick('b',false)
  pick('a')
  expect(events).toEqual(['select a','open b','select a'])
})
