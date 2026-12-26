import { partition } from './phrases'
import { load } from './wordIndex'

let cached:{sha:string, find:ReturnType<typeof partition>} | undefined
self.onmessage=async ({data:{sha,url,input,exact}})=>{
  try {
    if (!cached || cached.sha!==sha) {
      cached=undefined
      cached={sha,find:partition(await load<string[][]>(url,sha))}
    }
    self.postMessage({hits:cached.find(input,exact)})
  } catch {
    self.postMessage({failed:true})
  }
}
