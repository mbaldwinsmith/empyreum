"""Build private review HTML from local research and the Empyreum catalogue."""
import json,re,sqlite3,sys,datetime,hashlib
from pathlib import Path
from urllib.parse import urlparse
base=Path(__file__).resolve().parents[1]
folder=Path(sys.argv[1])
db=sqlite3.connect(Path(sys.argv[2]).resolve().as_uri()+'?mode=ro',uri=True)
snap=db.execute("select snapshot_id from active_snapshots where source_id='eng-webbe'").fetchone()[0]
if snap!=json.loads((base/"web/src/semantic-pin.json").read_text())["snapshot"]:
    raise ValueError("Unreviewed Scripture snapshot")
aliases=dict(db.execute('select alias,book from book_aliases where snapshot_id=?',(snap,)))
aliases['Psalm']='PSA'
from functools import lru_cache
@lru_cache(None)
def chapter(book,c):
    vs=list(db.execute('select label,id,body from segments where snapshot_id=? and book=? and chapter=? order by position',(snap,book,str(c))))
    if not vs:raise ValueError('Missing chapter')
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
    if name=='Psalm' and key=='catholic' or name in ['Sirach','Baruch'] or re.search(r'\d[ab]|\[',s) or name=='Psalm' and ':' in s and key!='psalm':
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
def validate_url(url,hosts):
    parts=urlparse(url)
    if parts.scheme!='https' or parts.netloc not in hosts or any(c.isspace() or c==chr(92) for c in url):
        raise ValueError('Unrecognised study source')
rows=[]
audit={}

for key,host in [('catholic',{'www.liturgyoffice.org.uk','liturgyoffice.org.uk','universalis.com','bible.usccb.org','stgregorys.org.uk','themostholynameofjesus.org.uk','parish.rcdow.org.uk','rcaos.org.uk','www.albanstephen.org'}),('anglican',{'www.churchofengland.org','almanac.oremus.org'}),('orthodox',{'www.oca.org'})]:
    for date,title,feast,url,refs in json.loads((folder/(key+'.json')).read_text()):
        validate_url(url,host)
        if urlparse(url).hostname=='bible.usccb.org' and not title.startswith('Provisional Gospel'):
            raise ValueError('US parallels must remain separate from England')
        datetime.date.fromisoformat(date)
        service=key if key!='anglican' else 'am' if title.startswith('Morning') else 'pm' if title.startswith('Evening') else key
        rows.append(dict(date=date,title=title,feast=feast,url=url,service=service,readings=[[role,r,passage(r,key)] for role,r in refs]))
if len({(r['service'],r['date']) for r in rows})!=len(rows):
    raise ValueError('Duplicate service on date')
if any(r['service']=='anglican' for r in rows):raise ValueError('Ambiguous office')
for service in ['am','pm','catholic','orthodox']:
    days={r['date'] for r in rows if r['service']==service and r['readings'] and not r['title'].startswith('Provisional Gospel')}
    audit[service]=[str(datetime.date(2027,1,1)+datetime.timedelta(days=i)) for i in range(365) if str(datetime.date(2027,1,1)+datetime.timedelta(days=i)) not in days]
    if not all(f'2027-01-{n:02}' in days for n in range(1,15)):raise ValueError('Missing pilot date')
    print(service,len(days),'dates,',sum(d.startswith('2027') for d in days),'/ 365 in 2027')
prompts=json.loads((folder/'prompts.json').read_text())
groups=json.loads((folder/'groups.json').read_text())
def encode(data):
    return json.dumps(data,ensure_ascii=False).replace('<',chr(92)+'u003c')
valid={r['date']+r['service'] for r in rows if r['readings']}
if not all(len(set(g))>1 and set(g)<=valid for g in groups):raise ValueError('Unknown comparison target')
original=[r for r in rows if r['date']=='2026-12-30' or '2027-01-01'<=r['date']<='2027-01-14']
approved=encode([original,prompts,groups[:2]])
if hashlib.sha256(approved.encode()).hexdigest()!='4a0a74ae52551f50ee2bc042b407d4290cbe1de6589ca8d4275223dabf56104e':
    raise ValueError('Pilot selection or devotional text changed. Renew review before claiming approval.')
# Extension mappings never change the signed-off input or implied release status.
mapping=folder/'psalms.json'
psalms=json.loads(mapping.read_text()) if mapping.exists() else {}
for tradition,items in psalms.items():
    for ref,(target,source) in items.items():
        validate_url(source,{'www.churchofengland.org'} if tradition=='anglican' else {'www.liturgyoffice.org.uk','liturgyoffice.org.uk','universalis.com'})
        if not ref.startswith('Psalm ') or not target.startswith('Psalm ') or not resolve_reference(target,'psalm'):
            raise ValueError('Unresolved psalm mapping')
def phrase(text,key):
    text=text.strip().replace('Matt. ','Matthew ').replace('Song of Solomon ','Song of Songs ')
    text=re.sub(r' *(?:–|-) *end of (\d+)',r'-\1:end',text)
    text=re.sub(' *[–-] *','-',text)
    if text=='Philemon':text+=' 1'
    if text.startswith('Song of Songs '):
        if 'SNG' not in aliases:return []
        text=text.replace('Song of Songs ','SNG ')
    bits=re.split(r'; *(?=(?:[123] )?[A-Z])',text)
    if len(bits)>1:
        result=[phrase(bit,key) for bit in bits]
        return sum(result,[]) if all(result) else []
    if re.search(r'-\d+:end$',text):
        name=text.split(':')[0].rsplit(' ',1)[0]
        if name not in aliases:return []
        end=int(text.rsplit('-',1)[1].split(':')[0])
        try:last=chapter(aliases[name],end)[-1][0]
        except (ValueError,IndexError):return []
        text=text[:-3]+last
    if key=='anglican' and text.startswith('Psalm '):
        record=psalms.get(key,{}).get(text)
        if record:return resolve_reference(record[0],'psalm')
    return passage(text,key)
def alternatives(ref,key):
    if ref.startswith(('Psalm ','Psalms ')) and ' (or) ' in ref:
        items=[]
        for option in ref.split(' ',1)[1].split(' (or) '):
            refs=['Psalm '+piece for piece in option.split(', ')]
            options=[phrase(v,key) for v in refs]
            items.append(['Psalms '+option,sum(options,[]) if all(options) else []])
        return items
    if ' or ' in ref and not ref.startswith('Psalm'):
        return [[v,phrase(v,key)] for v in ref.split(' or ')]
    opt=re.fullmatch(r'(.+? )([0-9]+): *\[([^]]+)\] *(.+)',ref)
    if opt:
        book,c,optional,core=opt.groups()
        return [[label,phrase(label,key)] for label in [book+c+':'+core,book+c+':'+optional+','+core]]
    opt=re.fullmatch(r'(.+?:[^[]+) *\[([^]]+)\]',ref)
    if opt:
        core,optional=opt.groups()
        core=core.strip()
        return [[v,phrase(v,key)] for v in [core,core+','+optional]]
    return []
conditions=folder/'conditions.json'
conditional=set(json.loads(conditions.read_text())) if conditions.exists() else set()
if not conditional<=valid:raise ValueError('Unknown conditional office')
for row in rows:
    if row['date']+row['service'] in conditional:row['conditional']=True
    key='anglican' if row['service'] in ('am','pm') else row['service']
    if row['title'].startswith('Provisional Gospel'):
        row['parallel']='USCCB' if urlparse(row['url']).hostname=='bible.usccb.org' else 'earlier English witness'
    for n,(role,ref,parts) in enumerate(row['readings']):
        if parts:continue
        options=alternatives(ref,key)
        if options:
            row.setdefault('choices',{})[n]=options
            continue
        match=psalms.get(key,{}).get(ref)
        if match:
            parts=resolve_reference(match[0],'psalm')
            row.setdefault('alignment',{})[n]=match
        else:
            parts=phrase(ref,key)
        row['readings'][n][2]=parts
payload=encode([rows,prompts,groups])
print('Without default text (includes choices)',sum(not segments for r in rows for _,_,segments in r['readings']),hashlib.sha256(payload.encode()).hexdigest())
if Path(sys.argv[3]).resolve().is_relative_to(base):raise ValueError('Keep private outputs outside the checkout')
Path(sys.argv[3]).with_suffix('.gaps.json').write_text(json.dumps(audit,indent=2))
Path(sys.argv[3]).write_text((base/'dev/emmaus.html').read_text().replace('/*PACK*/null',payload))
