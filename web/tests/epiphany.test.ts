import {describe,it,expect} from 'vitest'
import {topicURL,matrix} from '../src/discovery'
import guides from '../src/discovery.v1.json'
import {readerURL} from '../src/site'

describe('public discovery',()=>{
  it('has seven distinct, local landing pages and destinations',()=>{
    expect(new Set(guides.map(g=>g.slug)).size).toBe(7)
    for(const g of guides){
      expect(g.slug).toMatch(/^[a-z-]+$/)
      expect(g.steps).toHaveLength(3)
      expect(new URL(g.route,readerURL).origin).toBe(new URL(readerURL).origin)
    }
  })
  it('shares the selected record without copying the search box',()=>{
    const url=topicURL('connections','connection/abc','private filter')
    expect(url.href).toBe(readerURL+'?view=connections&id=connection%2Fabc')
    expect(topicURL('figures','mary','personal').searchParams.has('q')).toBe(false)
  })
  it('round trips source queries and keeps QR data ASCII',()=>{
    const url=topicURL('citations','a&b','λόγος + John 1:1')
    expect(url.searchParams.get('q')).toBe('λόγος + John 1:1')
    expect(url.searchParams.get('id')).toBe('a&b')
    expect(url.href).toMatch(/^[ -~]+$/)
    const code=matrix(url.href)
    expect(code.getModuleCount()%4).toBe(1)
    expect(code.isDark(0,0)).toBe(true)
    expect(code.isDark(1,1)).toBe(false)
  })
})
