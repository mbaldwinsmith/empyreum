import {expect,it} from 'vitest'
import {anchored,homeView} from '../src/sky-navigation'
import {project} from '../src/verse-field'

it('keeps the aimed point under the cursor after panning, including at zoom limits',()=>{
  const v={...homeView(),x:112,y:-82,zoom:2}
  for(const factor of [1.3,.65,100,.001]){
    const next=anchored(v,factor,[376,-203],12)
    expect(next.zoom).toBeGreaterThanOrEqual(.6)
    expect(next.zoom).toBeLessThanOrEqual(12)
    expect((376-next.x)/next.zoom).toBeCloseTo((376-v.x)/v.zoom)
    expect((-203-next.y)/next.zoom).toBeCloseTo((-203-v.y)/v.zoom)
  }
})

it('follows a moving pinch midpoint on a rotated, off-centre verse field',()=>{
  const v={...homeView(),yaw:.3,pitch:-.2,anchor:-1,x:60,y:-15}
  const star=new Float32Array([.62,-.33,.05])
  const xy=new Float32Array(2)
  project(star,xy,v,800,480)
  const x=xy[0]!,y=xy[1]!
  const next=anchored(v,1.9,[x-400,y-240],200,45,17)
  project(star,xy,{...next,anchor:-1},800,480)
  expect(xy[0]).toBeCloseTo(x+45,3)
  expect(xy[1]).toBeCloseTo(y+17,3)
})
