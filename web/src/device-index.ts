// Derived postings are optional. The worker verifies the pinned bytes before showing a hit.
const name='empyreum.paragraphs.v1'
export type Stored={key:string,bytes:ArrayBuffer,postings:string,checksum:string}
export async function storeRequest<T>(op:(s:IDBObjectStore)=>IDBRequest<T>,write=false,signal?:AbortSignal){
  signal?.throwIfAborted()
  return new Promise<T>((resolve,reject)=>{
    const open=indexedDB.open(name,2)
    let blocked=false
    // Later opens can queue behind a blocked upgrade without their own blocked event.
    const timer=setTimeout(unavailable,3000)
    open.onblocked=unavailable
    function unavailable(){
      clearTimeout(timer)
      blocked=true
      reject(new Error('Another tab is using an older index'))
    }
    open.onupgradeneeded=()=>{
      if(blocked||signal?.aborted){open.transaction?.abort();return}
      if(open.result.objectStoreNames.contains('sources'))open.result.deleteObjectStore('sources')
      open.result.createObjectStore('sources',{keyPath:'key'})
    }
    open.onerror=()=>{clearTimeout(timer);reject(open.error)}
    open.onsuccess=()=>{
      clearTimeout(timer)
      const db=open.result
      try{
        if(blocked)return
        signal?.throwIfAborted()
        const tx=db.transaction('sources',write?'readwrite':'readonly')
        const abort=()=>{try{tx.abort()}catch{/* already committed */}}
        const req=op(tx.objectStore('sources'))
        signal?.addEventListener('abort',abort,{once:true})
        tx.oncomplete=()=>{signal?.removeEventListener('abort',abort);resolve(req.result)}
        tx.onabort=()=>{signal?.removeEventListener('abort',abort);reject(tx.error)}
      }catch(error){reject(error)}finally{db.close()}
    }
  })
}
export async function removeIndex(){
  await storeRequest(s=>s.clear(),true)
}
export const localSource=(key:string,signal:AbortSignal)=>storeRequest<Stored|undefined>(s=>s.get(key),false,signal)
