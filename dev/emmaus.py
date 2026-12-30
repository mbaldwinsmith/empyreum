"""Build private review HTML from local research and the Empyreum catalogue."""
import json,re,sqlite3,sys,datetime,collections,hashlib
from pathlib import Path
from urllib.parse import urlparse
base=Path(__file__).resolve().parents[1]
folder=Path(sys.argv[1])
db=sqlite3.connect(Path(sys.argv[2]).resolve().as_uri()+'?mode=ro',uri=True)
snap=db.execute("select snapshot_id from active_snapshots where source_id='eng-webbe'").fetchone()[0]
assert snap==json.loads((base/"web/src/semantic-pin.json").read_text())["snapshot"]
aliases=dict(db.execute('select alias,book from book_aliases where snapshot_id=?',(snap,)))
aliases['Psalm']='PSA'
from functools import lru_cache
@lru_cache(None)
def chapter(book,c):
    vs=list(db.execute('select label,id,body from segments where snapshot_id=? and book=? and chapter=? order by position',(snap,book,str(c))))
    assert vs,(book,c)
    return vs
def passage(ref,key):
    # A complex source reference is never silently widened to a chapter.
    if not re.fullmatch(r'(?:[123] )?[A-Za-z ]+ [0-9: ,;–-]+(?:end)?',ref):return []
    if ref.startswith(('Jude ','2 John ','3 John ','Philemon ','Obadiah ')) and ':' not in ref:return []
    if ref.startswith(('Daniel 3:', 'Esther ', 'Joel ', 'Song of ', 'Tobit ', 'Judith ')):return []
    try:return resolve_reference(ref,key)
    except (KeyError,ValueError,AttributeError,AssertionError):return []
def resolve_reference(ref,key):
    name,s=re.fullmatch(r'(.+?) (\d.*)',ref).groups()
    if name=='Psalm' and key=='catholic' or name in ['Sirach','Baruch'] or re.search(r'\d[ab]|\[',s) or name=='Psalm' and ':' in s:
        return []
    b=aliases[name]
    out=[]
    c=None
    for piece in re.split('[,;] *',s.replace('–','-')):
        if c is None and ':' not in piece: piece+=':1-end'
        ch,v,endch,end=re.fullmatch(r'(?:(\d+):)?(\d+)(?:-(?:(\d+):)?(\d+|end))?',piece).groups()
        c=int(ch or c)
        last=int(endch or c)
        if last<c or last-c>10:return []
        for n in range(c,last+1):
            vs=chapter(b,n)
            if not vs:return []
            a=int(v) if c==n else 1
            z=int(end or v) if last==n and end!='end' else int(vs[-1][0])
            selected=[(l,i,t) for l,i,t in vs if l.isdigit() and a<=int(l)<=z]
            if z>200 or not selected or [int(l) for l,i,t in selected]!=list(range(a,z+1)) or any(not t.strip() for l,i,t in selected):return []
            out.append([f'{name} {n}:{a}'+(f'–{z}' if z>a else ''),f'#v1/edition:eng-webbe/{snap}/v/'+selected[0][1],[[l,t] for l,i,t in selected]])
        c=last
    return out
rows=[]
audit={}

for key,host in [('catholic',{'www.liturgyoffice.org.uk','liturgyoffice.org.uk','universalis.com'}),('anglican',{'www.churchofengland.org','almanac.oremus.org'}),('orthodox',{'www.oca.org'})]:
    for date,title,feast,url,refs in json.loads((folder/(key+'.json')).read_text()):
        assert urlparse(url).scheme=='https' and urlparse(url).hostname in host,url
        datetime.date.fromisoformat(date)
        service=key if key!='anglican' else 'am' if title.startswith('Morning') else 'pm' if title.startswith('Evening') else key
        rows.append(dict(date=date,title=title,feast=feast,url=url,service=service,readings=[[role,r,passage(r,key)] for role,r in refs]))
assert len({(r['service'],r['date']) for r in rows})==len(rows)
for service in ['am','pm','catholic','orthodox']:
    days={r['date'] for r in rows if r['service']==service and r['readings']}
    audit[service]=[str(datetime.date(2027,1,1)+datetime.timedelta(days=i)) for i in range(365) if str(datetime.date(2027,1,1)+datetime.timedelta(days=i)) not in days]
    assert all(f'2027-01-{n:02}' in days for n in range(1,15))
    print(service,len(days),'dates,',sum(d.startswith('2027') for d in days),'/ 365 in 2027')
Path(sys.argv[3]).with_suffix('.gaps.json').write_text(json.dumps(audit,indent=2))
prompts=json.loads((folder/'prompts.json').read_text())
groups=json.loads((folder/'groups.json').read_text())
def encode(data):
    return json.dumps(data,ensure_ascii=False).replace('<',chr(92)+'u003c')
valid={r['date']+r['service'] for r in rows if r['readings']}
assert all(len(g)>1 and set(g)<=valid for g in groups)
original=[r for r in rows if r['date']=='2026-12-30' or '2027-01-01'<=r['date']<='2027-01-14']
approved=encode([original,prompts,groups[:2]])
if hashlib.sha256(approved.encode()).hexdigest()!='4a0a74ae52551f50ee2bc042b407d4290cbe1de6589ca8d4275223dabf56104e':
    raise ValueError('Pilot selection or devotional text changed. Renew review before claiming approval.')
payload=encode([rows,prompts,groups])
print('references only',sum(not segments for r in rows for _,_,segments in r['readings']),hashlib.sha256(payload.encode()).hexdigest())
Path(sys.argv[3]).write_text((base/'dev/emmaus.html').read_text().replace('/*PACK*/null',payload))
