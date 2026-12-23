import { parseRoute } from './places'

// v1 stores bookmark keys only. v2 adds settings without rewriting any bookmarks.
const database = 'empyreum-reader'
type Store = 'marks' | 'settings'

export class Shelf {
  private db: IDBDatabase | undefined
  marks = new Set<string>()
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
      const large = tx.objectStore('settings').get('large')
      await finished(tx)
      for (const key of marks.result) if (typeof key === 'string' && parseRoute(key)) this.marks.add(key)
      if (typeof last.result === 'string' && parseRoute(last.result)) this.last = last.result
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
    return this.write(['settings'], tx => tx.objectStore('settings').put(key, 'last'))
  }

  resize(large: boolean) {
    this.large = large
    return this.write(['settings'], tx => tx.objectStore('settings').put(large, 'large'))
  }

  clear() {
    this.marks.clear()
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
