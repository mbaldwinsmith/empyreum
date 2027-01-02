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
  anchor=''
  empyrean=false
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
      const position=tx.objectStore('settings').get('position')
      const view=tx.objectStore('settings').get('empyrean')
      const recent=tx.objectStore('settings').get('recent')
      const notes=tx.objectStore('settings').get('notes')
      const paths=tx.objectStore('settings').get('paths')
      const large = tx.objectStore('settings').get('large')
      await finished(tx)
      for (const key of marks.result) if (typeof key === 'string' && parseRoute(key)) this.marks.add(key)
      if (typeof last.result === 'string' && parseRoute(last.result)) this.last = last.result
      if(position.result?.key===this.last && typeof position.result?.id==='string')this.anchor=position.result.id
      this.empyrean=view.result===true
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
      await finished(tx)
    } catch { this.disconnect() }
  }

  // Read and edit a single collection inside one serialised transaction.
  // Other tabs may have written or cleared it since this reader opened.
  private edit(tx:IDBTransaction, key:string, update:(current:unknown)=>unknown) {
    const store=tx.objectStore('settings')
    const req=store.get(key)
    req.onsuccess=()=>store.put(update(req.result),key)
  }

  async snapshot() {
    if(!this.db)return {marks:[...this.marks],notes:[...this.notes],paths:[...this.paths]}
    const tx=this.db.transaction(['marks','settings'])
    const marks=tx.objectStore('marks').getAllKeys()
    const notes=tx.objectStore('settings').get('notes')
    const paths=tx.objectStore('settings').get('paths')
    await finished(tx)
    return {marks:marks.result,notes:[...(notes.result??[])],paths:paths.result??[]}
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

  saveAnchor(key:string,id:string){
    if(!key || this.last!==key || this.anchor===id)return
    this.anchor=id
    return this.write(['settings'],tx=>{
      const settings=tx.objectStore('settings')
      const last=settings.get('last')
      last.onsuccess=()=>{if(last.result===key)settings.put({key,id},'position')}
    })
  }

  clearRecent(){
    this.recent=[]
    this.anchor=''
    this.last=''
    this.empyrean=false
    return this.write(['settings'],tx=>{
      for(const key of ['last','recent','empyrean','position'])tx.objectStore('settings').delete(key)
    })
  }

  remember(key: string,empyrean=false) {
    if (key === this.last && empyrean===this.empyrean) return Promise.resolve()
    this.empyrean=empyrean
    this.anchor=''
    this.last = key
    const visit=(items:string[])=>[key,...items.filter(k=>k!==key)].slice(0,30)
    this.recent=visit(this.recent)
    return this.write(['settings'], tx => {
      tx.objectStore('settings').delete('position')
      tx.objectStore('settings').put(empyrean,'empyrean')
      tx.objectStore('settings').put(key,'last')
      this.edit(tx,'recent',items=>visit(Array.isArray(items)?items:[]))
    })
  }

  annotate(key:string,value:string) {
    if (!parseRoute(key)) throw Error('Unknown note location')
    const apply=(notes:Map<string,string>)=>{
      if(value.trim())notes.set(key,value)
      else notes.delete(key)
      return notes
    }
    apply(this.notes)
    return this.write(['settings'],tx=>this.edit(tx,'notes',current=>
      apply(current instanceof Map?current:new Map())))
  }

  resize(large: boolean) {
    this.large = large
    return this.write(['settings'], tx => tx.objectStore('settings').put(large, 'large'))
  }

  savePath(revision:string,checked:boolean){
    const apply=(paths:Set<string>)=>{
      if(checked)paths.add(revision)
      else paths.delete(revision)
      return paths
    }
    apply(this.paths)
    return this.write(['settings'],tx=>this.edit(tx,'paths',current=>
      [...apply(new Set(Array.isArray(current)?current:[]))]))
  }
  async mergeStudy(data:{marks:string[],notes:[string,string][],paths:string[]}){
    const tx=this.db?.transaction(['settings','marks'],'readwrite')
    const settings=tx?.objectStore('settings')
    const complete=tx?finished(tx):undefined
    const notes=settings?.get('notes'), paths=settings?.get('paths')
    const marks=tx?.objectStore('marks').getAllKeys()
    const apply=()=>{
      const next=new Map<string,string>(notes?.result instanceof Map?notes.result:notes?[]:this.notes)
      const saved=new Set<string>(Array.isArray(paths?.result)?paths.result:paths?[]:this.paths)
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
    this.anchor=''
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
