"""Local read-only source audit. Input bytes are pinned with pins.json. Never exports approved content."""
from collections import Counter, defaultdict
from xml.parsers import expat
from pathlib import Path
import csv,gzip,hashlib,io,json,re,sys,zipfile,math
editions=['engDRA','eng-Brenton','eng-webbe']
def enc(obj):return json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode()
def size(obj):return len(gzip.compress(enc(obj),compresslevel=6,mtime=0))
def stats(values):
 v=sorted(values)
 return dict(n=len(v),total=sum(v),median=v[(len(v)-1)//2],p95=v[math.ceil(len(v)*.95)-1],max=v[-1])
def tidy(parts):return ' '.join(''.join(parts).split())
def scripture(src):
 z=zipfile.ZipFile(src+'.zip'); raw={}; blocks=Counter()
 for name in z.namelist():
  if not name.endswith('.usfm'):continue
  s=z.read(name).decode('utf-8-sig')
  key=re.search(r'\\id\s+(\S+)',s)[1]; assert key not in raw
  raw[key]=[]
  for kind,num in re.findall(r'\\(c|v)\s+(\S+)',s):
   if kind=='c':chapter=num
   else:raw[key].append((chapter,num))
  blocks.update(re.findall(r'\\(f|x|xt|vp)\s',s))
 z=zipfile.ZipFile(src+'.xml.zip')
 verses=[];notes=[];refs=[];counts=Counter();ids=Counter();xml={};chapters=defaultdict(list)
 stack=[]; book=chap=verse=note=ref=None
 def start(tag,a):
  nonlocal book,chap,verse,note,ref
  stack.append(tag);counts[tag]+=1
  if tag=='book':
   book=a['id'];chap=None;assert book not in xml;xml[book]=[]
  if tag=='c':chap=a['id']
  if tag=='v':
   assert verse is None and book and chap
   label=a['id'];xml[book].append((chap,label));ids[a['bcv']]+=1
   verse=[book,chap,label,a['bcv'],[]]
  if tag=='ve':
   assert verse;verse[-1]=tidy(verse[-1]);verses.append(verse)
   chapters[book,chap].append([verse[2],verse[-1]]);verse=None
  if tag in ('f','x'):
   assert note is None
   note=[tag,verse[:3] if verse else None,[],[]]
  if tag=='ref':
   assert ref is None
   ref=[a.get('tgt'),[],note[0] if note else 'other',verse[:3] if verse else None]
 def chars(txt):
  if note is not None:note[2].append(txt)
  elif verse is not None and not any(s in stack for s in ('vp','s','cl','cp','h','toc')):verse[4].append(txt)
  if ref is not None:ref[1].append(txt)
 def end(tag):
  nonlocal note,ref
  if tag=='ref':
   ref[1]=tidy(ref[1]);refs.append(ref)
   if note is not None:note[-1].append(ref[0])
   ref=None
  if tag in ('f','x'):
   note[2]=tidy(note[2]);notes.append(note);note=None
  assert stack.pop()==tag
 parser=expat.ParserCreate()
 parser.StartElementHandler=start;parser.EndElementHandler=end;parser.CharacterDataHandler=chars
 def reject(*args):raise ValueError('DTD forbidden')
 parser.StartDoctypeDeclHandler=reject
 with z.open(src+'_usfx.xml') as f:parser.ParseFile(f)
 assert not verse and not note and len(verses)==counts['v']==counts['ve']
 diff=[b for b in sorted(raw.keys()|xml.keys()) if raw.get(b)!=xml.get(b)]
 bcv=Counter('ambiguous' if ids[t]>1 else 'exact_key' if ids[t]==1 else 'absent' for t,*_ in refs)
 out=dict(files=len(raw),books_with_v=sum(bool(v) for v in xml.values()),no_v=[k for k,v in xml.items() if not v],
      USFM_blocks=blocks,USFX_tags={k:counts[k] for k in ['v','f','x','xt','vp','ref']},USFM_vs_USFX_label_mismatch=diff,
      repeated_bcv=sum(n>1 for n in ids.values()),repeated_local_labels=sum(n>1 for n in Counter(tuple(v[:3]) for v in verses).values()),
      non_numeric_labels=sum(not v[2].isdigit() for v in verses),empty_text_rows=sum(not v[4] for v in verses),
      ref_context=Counter(i[2] for i in refs),target_lookup=bcv,
      x_with_no_tagged_target=sum(n[0]=='x' and not n[-1] for n in notes),notes_without_verse=sum(n[1] is None for n in notes),
      chapter_gzip=stats([size([b,c,v]) for (b,c),v in chapters.items()]),book_rows={k:len(v) for k,v in xml.items()})
 Path(src+'.local.json').write_bytes(enc([verses,notes,refs]))
 return out
def graph():
 z=zipfile.ZipFile('open.zip');f=io.TextIOWrapper(z.open('cross_references.txt'),encoding='utf-8-sig')
 header=next(f).strip();rows=[];books=set();out=defaultdict(list);rev=defaultdict(list);bad=[];tokens={};pairs=set()
 for ix,line in enumerate(f,2):
  a,b,v=line.strip().split('\t');v=int(v);u,_,w=b.partition('-');w=w or u
  if not all(re.fullmatch(r'[1-3]?[a-zA-Z]+\.\d+\.\d+',p) for p in (a,u,w)):
   bad.append(ix);continue
  for p in (a,u,w):books.add(p.split('.')[0]);tokens.setdefault(p,len(tokens))
  key=lambda p:p.rsplit('.',1)[0]
  rows.append([ix,a,u,w,v]);pairs.add((a,b))
  out[key(a)].append([ix,tokens[a],tokens[u],tokens[w],v])
 chapters=list(out);index={c:i for i,c in enumerate(chapters)}
 assert len(chapters)==1189
 for bk in books:
  labels=[int(k.split('.')[1]) for k in chapters if k.startswith(bk+'.')]
  assert labels==list(range(1,len(labels)+1))
 for ix,a,u,w,v in rows:
  first,last=index[key(u)],index[key(w)]
  assert (first,int(u.split('.')[-1]))<=(last,int(w.split('.')[-1]))
  for k in chapters[first:last+1]:
   rev[k].append([ix,tokens[u],tokens[w],tokens[a],v])
 # Reverse lookup must find the original row in every intersected chapter.
 reverse_rows={k:{item[0] for item in items} for k,items in rev.items()}
 for ix,a,u,w,v in rows:
  if key(u)!=key(w):
   assert all(ix in reverse_rows[k] for k in chapters[index[key(u)]:index[key(w)]+1])
 Path('graph.local.json').write_bytes(enc([tokens,out,rev]))
 return dict(header=header,valid=len(rows),bad_lines=bad[:15],bad_count=len(bad),books=sorted(books),book_count=len(books),
  unique_pairs=len(pairs),ranges=sum(u!=w for i,a,u,w,v in rows),cross_chapter=sum(key(u)!=key(w) for i,a,u,w,v in rows),
  zero_votes=sum(v==0 for i,a,u,w,v in rows),negative_votes=sum(v<0 for i,a,u,w,v in rows),
  cross_book=sum(u.split('.')[0]!=w.split('.')[0] for i,a,u,w,v in rows),address_dictionary_gzip=size(list(tokens)),both_gzip=stats([size([out[k],rev[k]]) for k in out]),outgoing_gzip=stats(list(map(size,out.values()))),reverse_gzip=stats(list(map(size,rev.values()))))
def check():
 data={s:json.loads(Path(s+'.local.json').read_bytes()) for s in editions}
 v,n,r=data['eng-webbe']
 m=[note for note in n if note[1]==['2MA','7','6'] and note[-1]==['DEU.31.21']]
 assert any(t[:3]==['PSA','3','1'] and t[-1] for t in data['eng-Brenton'][0])
 assert any(t[:3]==['SIR','11','15-16'] and not t[-1] for t in v)
 assert len(m)==1 and re.search(r'\band 32:36\.',m[0][2])
 targets=[row for row in v if row[3] in ('DEU.31.21','DEU.32.36')]
 assert len(targets)==2 and len(set(x[3] for x in targets))==2 and all(t[-1] for t in targets)
 assert any(x[1]==['GEN','1','27'] and 'Mat. 19. 4.' in x[2] for x in data['eng-Brenton'][1])
 assert sum(x[3]=='MAT.19.4' for x in v)==1 and not any(x[3]=='MAT.19.4' for x in data['eng-Brenton'][0])
 for src,b,num in zip(editions,['DAN','DAG','DAG'],['58','59','60']):
  t=[x[-1] for x in data[src][0] if x[:3]==[b,'3',num]]
  assert len(t)==1 and 'angel' in t[0].lower(),(src,t)
 print('Two note targets, external Matthew address and three Daniel samples passed')
if __name__=='__main__':
 for fn,meta in json.loads(Path('pins.json').read_text()).items():
  if fn.endswith('.txt') and not Path(fn).exists():continue  # optional STEP inspection
  assert hashlib.sha256(Path(fn).read_bytes()).hexdigest()==meta['sha256'],fn
 report={s:scripture(s) for s in editions};report['open']=graph()
 Path('results.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
 check()
