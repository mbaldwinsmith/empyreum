import {expect,it} from 'vitest'
import {starTaps} from '../src/cosmos'

function sky(){
  const taps=starTaps()
  const events:string[]=[]
  const pick=(id:string,double=false)=>taps.pick(id,double,
    ()=>events.push('read '+id),()=>events.push('switch '+id))
  return {pick,events,reset:taps.reset}
}

it('reads first and switches only on the next press of that star',()=>{
  const {pick,events}=sky()
  pick('a')
  pick('a')
  pick('a')
  expect(events).toEqual(['read a','switch a','read a'])
})

it('switching targets or refreshing the sky cancels a pending repeat',()=>{
  const {pick,events,reset}=sky()
  pick('a')
  pick('b')
  pick('a')
  reset()
  pick('a')
  pick('a')
  expect(events).toEqual(['read a','read b','read a','read a','switch a'])
})

it('a rapid double press switches directly and consumes any pending repeat',()=>{
  const {pick,events}=sky()
  pick('a')
  pick('b',true)
  pick('a')
  pick('a',true)
  pick('a')
  expect(events).toEqual(['read a','switch b','read a','switch a','read a'])
})
