import { parseRoute } from './places'

// v1 stores bookmark keys only. v2 adds settings without rewriting any bookmarks.
const database = 'empyreum-reader'
type Store = 'marks' | 'settings'

export class Shelf {
  private db: IDBDatabase | undefined
  marks = new Set<string>()
  notes = new Map<string,string>()
  paths=new Set<string>()
  recent:string[]=[]
  last = ''
  large = false
  get persistent() { return !!this.db }

  async init() {
    try {
      this.db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open(database, 2)
        let blocked = false
        req.onupgradeneeded = event => {
          if (event.oldVersion < 1) req.result.createObjectStore('marks')
          if (event.oldVersion < 2) req.result.createObjectStore('settings')
        }
        req.onblocked = () => { blocked = true; reject() }
        req.onerror = () => reject()
        req.onsuccess = () => blocked ? req.result.close() : resolve(req.result)
      })
      this.db.onversionchange = () => this.disconnect()
      const tx = this.db.transaction(['marks', 'settings'])
      const marks = tx.objectStore('marks').getAllKeys()
      const last = tx.objectStore('settings').get('last')
      const recent=tx.objectStore('settings').get('recent')
      const notes=tx.objectStore('settings').get('notes')
      const paths=tx.objectStore('settings').get('paths')
      const large = tx.objectStore('settings').get('large')
      await finished(tx)
      for (const key of marks.result) if (typeof key === 'string' && parseRoute(key)) this.marks.add(key)
      if (typeof last.result === 'string' && parseRoute(last.result)) this.last = last.result
      if (Array.isArray(recent.result)) this.recent=recent.result.filter(k=>typeof k==='string' && parseRoute(k)).slice(0,30)
      if (notes.result instanceof Map) for (const [key,value] of notes.result)
        if (typeof key==='string' && parseRoute(key) && typeof value==='string') this.notes.set(key,value)
      if(Array.isArray(paths.result))for(const v of paths.result)
        if(typeof v==='string' && /^[a-f0-9]{64}$/.test(v))this.paths.add(v)
      this.large = large.result === true
    } catch { this.disconnect() }
  }

  private disconnect() {
    this.db?.close()
    this.db = undefined
  }

  private async write(stores: Store[], change: (tx: IDBTransaction) => void) {
    if (!this.db) return
    try {
      const tx = this.db.transaction(stores, 'readwrite')
      change(tx)
      tx.commit?.()
      await finished(tx)
    } catch { this.disconnect() }
  }

  toggle(key: string) {
    const remove = this.marks.has(key)
    if (remove) this.marks.delete(key)
    else this.marks.add(key)
    return this.write(['marks'], tx => {
      const marks = tx.objectStore('marks')
      if (remove) marks.delete(key)
      else marks.put(true, key)
    })
  }

  remember(key: string) {
    if (key === this.last) return Promise.resolve()
    this.last = key
    this.recent=[key,...this.recent.filter(k=>k!==key)].slice(0,30)
    return this.write(['settings'], tx => {
      tx.objectStore('settings').put(key,'last')
      tx.objectStore('settings').put(this.recent,'recent')
    })
  }

  annotate(key:string,value:string) {
    if (!parseRoute(key)) throw Error('Unknown note location')
    if (value.trim()) this.notes.set(key,value)
    else this.notes.delete(key)
    return this.write(['settings'],tx=>tx.objectStore('settings').put(this.notes,'notes'))
  }

  resize(large: boolean) {
    this.large = large
    return this.write(['settings'], tx => tx.objectStore('settings').put(large, 'large'))
  }

  savePaths(){
    return this.write(['settings'],tx=>tx.objectStore('settings').put([...this.paths],'paths'))
  }
  async mergeStudy(data:{marks:string[],notes:[string,string][],paths:string[]}){
    const tx=this.db?.transaction(['settings','marks'],'readwrite')
    const settings=tx?.objectStore('settings')
    const complete=tx?finished(tx):undefined
    const notes=settings?.get('notes'), paths=settings?.get('paths')
    const marks=tx?.objectStore('marks').getAllKeys()
    const apply=()=>{
      const next=new Map<string,string>(notes?.result instanceof Map?notes.result:this.notes)
      const saved=new Set<string>(Array.isArray(paths?.result)?paths.result:this.paths)
      const keys=new Set<string>(marks?marks.result.filter((k):k is string=>typeof k==='string'):this.marks)
      for(const [k,v] of data.notes)if(!next.has(k))next.set(k,v)
      for(const k of data.paths)saved.add(k)
      for(const k of data.marks)keys.add(k)
      const merged={format:'empyreum-study-1',marks:[...keys],notes:[...next],paths:[...saved]}
      if(keys.size+next.size+saved.size>20000 || new Blob([JSON.stringify(merged)]).size>8000000)throw Error()
      settings?.put(next,'notes')
      settings?.put([...saved],'paths')
      for(const k of data.marks)tx?.objectStore('marks').put(true,k)
      return ()=>{this.notes=next;this.paths=saved;this.marks=keys}
    }
    if(!marks){apply()();return}
    let update:(()=>void)|undefined
    marks.onsuccess=()=>{try{update=apply()}catch{tx!.abort()}}
    await complete
    update!()
  }
  clear() {
    this.paths.clear()
    this.marks.clear()
    this.notes.clear()
    this.recent=[]
    this.large = false
    this.last = ''
    return this.write(['marks', 'settings'], tx => {
      tx.objectStore('marks').clear()
      tx.objectStore('settings').clear()
    })
  }
}

function finished(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = tx.onerror = () => reject()
  })
}
