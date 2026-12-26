export type Kind = 'tag' | 'parallel' | 'editorial'
export type Edge = { id:string, from:string, to:string, kind:Kind, broad:boolean }
export type Step = { id:string, next:string, reverse:boolean }
export type Request = {
  edges:Edge[], start:string, end:string, kinds:Kind[], backwards:boolean
}
export type Result = { status:'found'|'limit'|'missing', steps:Step[] }
type Candidate = { steps:Step[], penalty:number, key:string }

// Layered breadth-first search. One best prefix per node at each depth.
// A shorter prefix dominates any longer prefix regardless of its penalty.
export function trace(q:Request, budget=50_000):Result {
  const stop = (status:'limit'|'missing'):Result => ({ status, steps:[] })
  const adj = new Map<string, (Step & { penalty:number })[]>()
  function add(edge:Edge, reverse:boolean) {
    const at = reverse ? edge.to : edge.from
    const list = adj.get(at) ?? []
    list.push({ id:edge.id, next:reverse ? edge.from : edge.to, reverse,
      penalty:(edge.broad ? 2 : 0) + Number(reverse && edge.kind !== 'parallel') })
    adj.set(at,list)
  }
  if (q.start === q.end) return { status:'found', steps:[] }
  for (const e of q.edges) {
    if (--budget < 0) return stop('limit')
    if (!q.kinds.includes(e.kind)) continue
    add(e,false)
    if (q.backwards || e.kind === 'parallel') add(e,true)
  }
  let layer = new Map<string,Candidate>([[q.start,{steps:[], penalty:0, key:''}]])
  const seen = new Set([q.start])
  for (let depth=1; depth<=6; depth++) {
    const next = new Map<string,Candidate>()
    for (const [at,prefix] of layer) {
      for (const {id,reverse,next:node,penalty} of adj.get(at) ?? []) {
        if (--budget < 0) return stop('limit')
        if (seen.has(node)) continue
        const old = next.get(node)
        const cost = prefix.penalty + penalty
        const key = prefix.key + '/' + id
        if (old && (old.penalty < cost || (old.penalty === cost && old.key <= key))) continue
        next.set(node,{key,penalty:cost,steps:[...prefix.steps,{id,next:node,reverse}]})
      }
    }
    const route = next.get(q.end)
    if (route) return {status:'found', steps:route.steps}
    if (!next.size) return stop('missing')
    for (const node of next.keys()) seen.add(node)
    layer = next
  }
  return stop('limit')
}
