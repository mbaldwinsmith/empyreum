import { load, term } from './wordIndex'

const cache = new Map<string, Record<string,number[]>>()
self.onmessage = async ({data}) => {
  const { seq, root, mode, input, shards } = data
  try {
    const { lookup, bucket } = term(mode,input)
    const sha = shards[bucket]
    const map = cache.get(sha) ?? await load<Record<string,number[]>>(root+'s'+bucket+'.json',sha)
    if (cache.size >= 4) cache.delete(cache.keys().next().value!)
    cache.set(sha,map)
    self.postMessage({ seq, hits:map[lookup] ?? [] })
  } catch {
    self.postMessage({ seq, error:true })
  }
}
