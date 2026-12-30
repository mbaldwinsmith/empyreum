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
def chapter(book,c):
    vs=list(db.execute('select label,id,body from segments where snapshot_id=? and book=? and chapter=? order by position',(snap,book,str(c))))
    assert vs,(book,c)
    return vs
def passage(ref,key):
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
        for n in range(c,last+1):
            vs=chapter(b,n)
            a=int(v) if c==n else 1
            z=int(end or v) if last==n and end!='end' else int(vs[-1][0])
            selected=[(l,i,t) for l,i,t in vs if l.isdigit() and a<=int(l)<=z]
            if not selected or [int(l) for l,i,t in selected]!=list(range(a,z+1)) or any(not t.strip() for l,i,t in selected):return []
            out.append([f'{name} {n}:{a}'+(f'–{z}' if z>a else ''),f'#v1/edition:eng-webbe/{snap}/v/'+selected[0][1],[[l,t] for l,i,t in selected]])
        c=last
    return out
rows=[]
for key,host in [('catholic',{'www.liturgyoffice.org.uk','liturgyoffice.org.uk','universalis.com'}),('anglican',{'www.churchofengland.org'}),('orthodox',{'www.oca.org'})]:
    for date,title,feast,url,refs in json.loads((folder/(key+'.json')).read_text()):
        assert urlparse(url).scheme=='https' and urlparse(url).hostname in host,url
        datetime.date.fromisoformat(date)
        service='am' if title.startswith('Morning') else 'pm' if title.startswith('Evening') else key
        rows.append(dict(date=date,title=title,feast=feast,url=url,service=service,readings=[[role,r,passage(r,key)] for role,r in refs]))
assert len({(r['service'],r['date']) for r in rows})==len(rows)
for service in ['am','pm','catholic','orthodox']:
    days={r['date'] for r in rows if r['service']==service}
    assert all(f'2027-01-{n:02}' in days for n in range(1,15))
    print(service,len(days),'dates,',sum(d.startswith('2027') for d in days),'/ 365 in 2027')
payload=json.dumps([rows,json.loads((folder/'prompts.json').read_text()),json.loads((folder/'groups.json').read_text())],ensure_ascii=False).replace('<','\\u003c')
print('references only',sum(not segments for r in rows for _,_,segments in r['readings']),hashlib.sha256(payload.encode()).hexdigest())
Path(sys.argv[3]).write_text((base/'dev/emmaus.html').read_text().replace('/*PACK*/null',payload))
