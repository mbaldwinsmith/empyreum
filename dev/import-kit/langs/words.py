"""Local, limited word occurrence tests. No analysis data is published."""
from pathlib import Path
from xml.etree import ElementTree as ET
import json,hashlib,re,sqlite3,unicodedata as ud,struct,zipfile,zlib
for name,pin in json.loads(Path('pins.json').read_text()).items():
 assert hashlib.sha256(Path(name).read_bytes()).hexdigest()==pin['sha256']
db=sqlite3.connect(':memory:')
db.executescript("""
create table token(id integer primary key, edition, loc, pos, original, exact, loose, lemma, morph, upstream, unique(edition,loc,pos));
create index exact_hit on token(edition,exact);
create index loose_hit on token(edition,loose);
create index lemma_hit on token(edition,lemma);
create table alignment(a,b,evidence,state);
""")
def loose(x):
 # Optional discovery only, remove marks before case folding (Greek iota subscript).
 return ''.join(c for c in ud.normalize('NFD',x) if not ud.category(c).startswith('M')).casefold()
def add(ed,loc,raw,form,lemma=None,morph=None,key=None):
 pos=positions.get((ed,loc),0)+1;positions[ed,loc]=pos
 db.execute('insert into token values(null,?,?,?,?,?,?,?,?,?)',(ed,loc,pos,raw,ud.normalize('NFC',form),loose(form),lemma,morph,key))
positions={}
for v in ET.parse('heb.xml').iterfind('.//{*}verse'):
 for w in v.findall('{*}w'): # Direct words only. Leave variants for a full adapter.
  raw=''.join(w.itertext())
  add('oshb',v.get('osisID'),raw,raw.replace('/',''),w.get('lemma'),w.get('morph'),w.get('id'))
for line in Path('grc.txt').read_text().splitlines():
 loc,pos,parse,raw,form,normal,lemma=line.split()
 add('morphgnt',loc,raw,form,lemma,pos+' '+parse)
for line in Path('lxx.txt').read_text().splitlines():
 if line.strip():
  loc,raw=line.split(maxsplit=1)
  add('swete',loc,raw,raw.strip('.,·;;:!?“”()[]'))
# Limited SWORD zText probe, check book and chapter headings before selecting the opening verse.
# Use a maintained SWORD reader with the Vulg reference table for production.
z=zipfile.ZipFile('lat.zip')
def raw(suffix):return z.read('modules/texts/ztext/vulgclementine/nt.'+suffix)
for i,(start,length,_) in enumerate(struct.iter_unpack('<III',raw('bzs'))):
 data=zlib.decompress(raw('bzz')[start:start+length])
 if b'<div osisID="John"' not in data[:120]:continue
 lines=[data[off:off+n].decode() for j,off,n in struct.iter_unpack('<IIH',raw('bzv')) if i==j]
 assert 'osisID="John.1"' in lines[1]
 for num,frag in enumerate(lines[2:5],1):
  for word in re.findall(r'[^\W\d_]+',re.sub(r'<[^>]*>',' ',frag)):
   add('vulg','John.1.'+str(num),word,word)
 break
def hit(ed,q,mode='loose',loc=None):
 assert mode in ['loose','exact','lemma']
 sql='select id,loc,pos,original from token where edition=? and '+mode+'=? order by id'
 return [s for s in db.execute(sql,(ed,loose(q) if mode=='loose' else ud.normalize('NFC',q))) if not loc or s[1]==loc]
g=hit('morphgnt','λογος',loc='040101');l=hit('vulg','verbum',loc='John.1.1')
assert len(g)==len(l)==3
assert not hit('morphgnt','λογος','exact',loc='040101')
assert hit('morphgnt','λόγος','exact')==hit('morphgnt',ud.normalize('NFD','λόγος'),'exact')
assert len(hit('morphgnt','λόγος','lemma'))>len(hit('morphgnt','λόγος','exact'))
assert hit('oshb','בראשית',loc='Gen.1.1') and hit('oshb','b/7225','lemma',loc='Gen.1.1')
assert hit('swete','ἀρχή',loc='1.1.1')
assert not hit('vulg','verbum','lemma') and not hit('swete','ἀρχή','lemma')
# One explicit local test pair. Never generate a Cartesian product of all nine.
db.execute("insert into alignment values(?,?,?,'fixture')",(g[0][0],l[0][0],'UI test only'))
assert db.execute('select a from alignment where b=?',(l[0][0],)).fetchone()==(g[0][0],)
assert db.execute("select count(*) from alignment where state='approved'").fetchone()==(0,)
print(json.dumps(dict(sample_positions=dict(db.execute('select edition,count(*) from token group by edition')),john_logos_exact=len(hit('morphgnt','λόγος','exact')),john_logos_lemma=len(hit('morphgnt','λόγος','lemma')),john_1_1_greek=len(g),john_1_1_latin=len(l),fixture_pairs=1,approved_pairs=0),indent=2))
