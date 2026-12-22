"""Local Chromium worker timing. No data leaves loopback. Only expose named test assets."""
import os,http.server as hs,threading,shutil,json
from pathlib import Path
from playwright.sync_api import sync_playwright
worker=b"""
importScripts('/mini.js');
onmessage=async({data:file})=>{
 try{
  const raw=await(await fetch('/'+file)).text();
  let t=performance.now()
  const index=MiniSearch.loadJSON(raw,{fields:['text']})
  const load=performance.now()-t;
  const words=['mercy','Jerusalem','angel','have mercy','earth','Moses','king','wisdom','bread','light']
  const times=[];let hits=0
  for(let i=0;i<100;i++){
    t=performance.now(); hits+=index.search(words[i%10],{combineWith:'AND'}).length;times.push(performance.now()-t)
  }
  times.sort((a,b)=>a-b)
  postMessage({loadMs:load,p95ms:times[94],hits})
 }catch(e){postMessage({error:String(e)})}
}
"""
editions=['engDRA','eng-Brenton','eng-webbe']
files=[ed+suffix+'.index.json' for ed in editions for suffix in ('.GEN','')]
class Server(hs.BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path=='/': data,mime=b'<!doctype html><title>Local search check</title>','text/html'
  elif self.path=='/worker.js':data,mime=worker,'text/javascript'
  elif self.path=='/mini.js':data,mime=Path('node_modules/minisearch/dist/umd/index.js').read_bytes(),'text/javascript'
  elif self.path[1:] in files:data,mime=Path(self.path[1:]).read_bytes(),'application/json'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*args):pass
with hs.ThreadingHTTPServer(('127.0.0.1',0),Server) as server,sync_playwright() as pw:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 browser=pw.chromium.launch(headless=True,executable_path=os.environ.get("CHROMIUM"))
 page=browser.new_page()
 page.goto('http://127.0.0.1:'+str(server.server_port))
 results={'browser':browser.version}
 for name in files:
  obs=[]
  for i in range(3):
   r=page.evaluate("""file=>new Promise((res,rej)=>{
     const w=new Worker('/worker.js')
     const tm=setTimeout(()=>{w.terminate();rej('timeout')},30000)
     w.onerror=e=>rej(e.message)
     w.onmessage=e=>{clearTimeout(tm);w.terminate();res(e.data)}
     w.postMessage(file)
   })""",name)
   assert 'error' not in r and r['hits']>0,r
   if '.GEN.' not in name:assert r['hits']==json.load(open('search.json'))['results'][name.split('.')[0]]['totalHits']
   obs.append(r)
  results[name]=obs
 browser.close();server.shutdown()
 print(json.dumps(results,indent=2))
