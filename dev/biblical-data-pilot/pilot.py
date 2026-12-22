"""Rebuild a local alignment demonstration. Python 3.10+ with SQLite, no network."""
import hashlib, json, csv, sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LABELS = {'angels':'Invocation of the angels', 'heavens':'Invocation of the heavens',
          'works':'Invocation of all works'}

def extract(doc):
    """Small USJ subset for the examples. Preserve raw USJ in the snapshot.
    Treat verse starts as milestones. Exclude notes and titles from reading text.
    Unknown structures abort, so the data cannot silently disappear.
    """
    if doc.get('type') != 'USJ':
        raise ValueError('Expected USJ')
    rows = []
    book = chapter = None
    def walk(node):
        nonlocal book, chapter
        if isinstance(node,str):
            if not node.strip() and not rows:
                return
            if not rows or rows[-1][:2] != [book,chapter]:
                raise ValueError('Reading text without verse')
            rows[-1][3] += node
            return
        kind = node['type']
        if kind == 'book':
            if book is not None:
                raise ValueError('Use one book per document')
            book=node['code']
        elif kind == 'chapter':
            chapter=str(node['number'])
        elif kind == 'verse':
            if not (book and chapter):
                raise ValueError('Missing book or chapter')
            rows.append([book,chapter,str(node['number']),''])
        elif kind == 'note' or node.get('marker') in ('s','s1','s2','h','mt','mt1','r','toc1','toc2','toc3'):
            return
        elif kind in ('USJ','para','char','ref'):
            if kind=='para' and rows and rows[-1][3]:
                rows[-1][3]+='\n'
            for item in node.get('content',[]):
                walk(item)
        else:
            raise ValueError(f'Unsupported element: {kind}')
    walk(doc)
    for r in rows:
        r[3]=r[3].strip()
        if not r[3]:
            raise ValueError('Empty verse')
    return rows

def build():
    db=sqlite3.connect(':memory:')
    db.executescript((ROOT/'schema.sql').read_text(encoding='utf8'))
    with (ROOT/'sources.csv').open(encoding='utf8', newline='') as f:
        db.executemany('INSERT INTO source VALUES(?,?,?,?,?,?,?,?,?)',list(csv.reader(f))[1:])
    db.executemany('INSERT INTO passage VALUES(?,?)',LABELS.items())
    for path in sorted((ROOT/'sample').glob('eng*.json')):
        edition=path.stem
        raw=path.read_bytes()
        digest=hashlib.sha256(raw).hexdigest()
        snapshot=edition+'@'+digest
        segments=extract(json.loads(raw))
        url=f'https://ebible.org/{edition}/{segments[0][0]}03.htm'
        db.execute('INSERT INTO snapshot VALUES(?,?,?,?,?,?)',
          (snapshot,edition,url,'Short opening fragments transcribed into sample USJ, 2026-12-22. No complete verses.',digest,raw.decode()))
        for i,(book,ch,v,line) in enumerate(segments,1):
            db.execute('INSERT INTO segment(snapshot_id,book,chapter,verse,position,excerpt) VALUES(?,?,?,?,?,?)',
                (snapshot,book,ch,v,i,line))
    for edition,book,ch,v,key in json.loads((ROOT/'sample/links.json').read_text()):
        [(sid,)]=db.execute('''SELECT g.id FROM segment g JOIN snapshot n ON g.snapshot_id=n.id
            WHERE n.source_id=? AND g.book=? AND g.chapter=? AND g.verse=?''',(edition,book,ch,v)).fetchall()
        db.execute("INSERT INTO alignment VALUES(?,?,?,'candidate')",
                   (key,sid,'Opening words identify the addressee. Pending human review.'))
    # Manually transcribed reference from the rendered note, not an inference.
    note="See Deuteronomy 31:21 and 32:36."
    for target in ["Deuteronomy 31:21","Deuteronomy 32:36"]:
        db.execute("""INSERT INTO editorial_reference
            (source_id,source_anchor,note_url,note_excerpt,target_label,kind,state)
            VALUES('eng-webbe','2MA 7:6','https://ebible.org/eng-webbe/2MA07.htm',
            ?,?,'edition_note_points_to','candidate')""",(note,target))
    db.commit()
    return db

def test(db):
    assert db.execute('PRAGMA integrity_check').fetchone()==('ok',)
    assert not list(db.execute('PRAGMA foreign_key_check'))
    assert db.execute("SELECT count(*) FROM editorial_reference WHERE target_segment IS NULL AND state='candidate'").fetchone()[0]==2
    refs=dict(db.execute("SELECT edition,verse FROM comparison WHERE passage_id='angels'"))
    assert refs=={'engDRA':'58','eng-Brenton':'59','eng-webbe':'60'}
    assert db.execute('SELECT count(*) FROM comparison').fetchone()[0]==9
    for key,excerpt,credit,notice in db.execute('SELECT passage_id,excerpt,credit,notice FROM comparison'):
        assert key in excerpt.lower() and credit and notice.startswith('https://')
    assert not db.execute('SELECT * FROM approved_only').fetchall()
    db.execute("UPDATE alignment SET state='approved' WHERE passage_id='angels'")
    assert db.execute('SELECT count(*) FROM approved_only').fetchone()[0]==3
    db.rollback()
    assert not db.execute('SELECT * FROM approved_only').fetchall()
    sample=json.loads((ROOT/'sample/engDRA.json').read_text())
    sample['content'][-1]['content'].extend([{'type':'note','content':['not Scripture']},
                                             {'type':'char','content':[' test']}])
    assert extract(sample)[-1][3]=='O ye heavens, test'
    try:
        db.execute('INSERT INTO segment(snapshot_id,book,chapter,verse,position,excerpt) SELECT snapshot_id,book,chapter,verse,99,excerpt FROM segment LIMIT 1')
    except sqlite3.IntegrityError:
        db.rollback()
    else:
        raise AssertionError('Duplicate local reference accepted')

if __name__=='__main__':
    db=build()
    test(db)
    out=ROOT/'output'
    out.mkdir(exist_ok=True)
    target=out/'pilot.sqlite'
    with sqlite3.connect(target) as disk:
        db.backup(disk)
    disk.close()
    cur=db.execute('SELECT * FROM comparison ORDER BY passage_id,edition')
    with (out/'comparison.csv').open('w',encoding='utf-8',newline='') as f:
        w=csv.writer(f)
        w.writerow([d[0] for d in cur.description])
        w.writerows(cur)
    print('Checks passed. 9 candidate alignments, 2 unresolved note targets, 0 approved. Local preview only.')
    for row in db.execute("SELECT edition,book,chapter,verse,excerpt FROM comparison WHERE passage_id='angels'"):
        print(*row)
    db.close()
