"""Exercise a narrow candidate resolver. No cross-edition equivalences or approval."""
import sqlite3,json,re
from collections import Counter
v,n,r=json.load(open('eng-webbe.local.json'))
db=sqlite3.connect(':memory:')
db.executescript('''
CREATE TABLE segment(id INTEGER PRIMARY KEY, book, chapter, label, address, readable, UNIQUE(book,chapter,label));
CREATE INDEX lookup ON segment(address);
CREATE TABLE claim(src, start, stop, kind, evidence);
CREATE INDEX forward ON claim(src);
CREATE INDEX reverse ON claim(start,stop);
''')
db.executemany('insert into segment values(?,?,?,?,?,?)',((i,*t[:4],bool(t[4])) for i,t in enumerate(v)))
def resolve(address):
 rows=db.execute('select id from segment where address=?',(address,)).fetchall()
 return rows[0][0] if len(rows)==1 else None
def candidate(src,start,end,kind,evidence):
 a=resolve(start);b=resolve(end)
 origin=db.execute('select id from segment where book=? and chapter=? and label=?',src).fetchone()
 assert origin and a is not None and b is not None and b>=a,(src,start,end)
 db.execute('insert into claim values(?,?,?,?,?)',(origin[0],a,b,kind,evidence))
for i,(addr,display,context,src) in enumerate(r):
 if context not in ('x','f') or not src:continue
 # Only infer an end where both printed endpoints are explicit in this familiar form.
 m=re.search(r'(\d+):(\d+)[-–](\d+)\s*[.,;]?$',display)
 if m and addr.endswith('.'+m[1]+'.'+m[2]):
  candidate(src,addr,addr.rsplit('.',1)[0]+'.'+m[3],'printed-range','ref/'+str(i))
 else:candidate(src,addr,addr,'tagged-start','ref/'+str(i))
for i,(kind,src,body,targets) in enumerate(n):
 if not src or len(targets)!=1:continue
 book,ch,vs=targets[0].split('.')
 m=re.search(r'\b'+re.escape(ch+':'+vs)+r' and (\d+):(\d+)\b',body)
 if m:
  addr=book+'.'+m[1]+'.'+m[2]
  candidate(src,addr,addr,'inherited-book','note/'+str(i))
def outgoing(src):
 return db.execute('select a.address,b.address,c.kind from claim c join segment a on a.id=c.start join segment b on b.id=c.stop where src=?',(resolve(src),)).fetchall()
def incoming(dst):
 return db.execute('select s.address from claim c join segment s on s.id=c.src where ? between c.start and c.stop',(resolve(dst),)).fetchall()
assert {a for a,b,k in outgoing('2MA.7.6')}=={'DEU.31.21','DEU.32.36'}
for dst in ['DEU.31.21','DEU.32.36']:assert ('2MA.7.6',) in incoming(dst)
assert incoming('PRO.31.20')
print(json.dumps(dict(counts=dict(db.execute('select kind,count(*) from claim group by kind')),example=outgoing('2MA.7.6'),note_only_targets=db.execute('select count(*) from claim c join segment s on s.id=c.start where s.readable=0').fetchone()[0]),indent=2))
