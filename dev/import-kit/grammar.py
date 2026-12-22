from usfm_grammar import USFMParser
import zipfile,re,json,sys,os,time,gc
def walk(x):
 if type(x)==dict:
  if x.get('type')=='verse': yield x['number']
  for child in x.get('content',[]):yield from walk(child)
for src in sys.argv[1:]:
 z=zipfile.ZipFile(src+'.zip')
 for name in z.namelist():
  if not name.endswith('.usfm'):continue
  t=time.perf_counter()
  s=z.read(name).decode('utf-8-sig');v=re.findall(r'\\v\s+(\S+)',s)
  try:
   p=USFMParser(usfm_string=s)
   if p.errors: result=['diagnostic',len(p.errors),str(p.errors[:1])[:125]]
   else:
    w=list(walk(p.to_usj()))
    result=['ok' if w==v else 'mismatch',len(w),'']
   del p
  except Exception as ex:result=['exception',0,repr(ex)[:120]]
  print(json.dumps([name,len(v),*result,round(time.perf_counter()-t,3)]),flush=True);gc.collect()
