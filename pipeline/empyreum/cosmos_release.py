"""Bind curated reading suggestions only to their reviewed edition."""
import hashlib
import json
import re


def supplement(pins, data):
    decision = json.loads((pins / 'decisions-29.json').read_bytes())
    if decision['version'] != 1:
        raise ValueError('Unknown editorial register')
    for path, expected in decision['accepted'].items():
        if hashlib.sha256((pins / path).read_bytes()).hexdigest() != expected:
            raise ValueError('Review expired for ' + path)
    batch = json.loads((pins / 'witnesses-29.json').read_bytes())
    if any(batch[k] != data[k] for k in ('version', 'edition', 'snapshot')):
        raise ValueError('Reading edition changed')
    codes = {code for packet in ('G07', 'St-John', 'John-21-Chapters')
             for code in decision['packets'][packet]['accepted']}
    codes.update(set(decision['packets']['C09']['accepted']) & {'R1', 'B7', 'B8', 'A1'})
    if {row['code'] for row in batch['items']} != codes:
        raise ValueError('Witness decisions do not match')
    active = [row for row in batch['items'] if row['revision'] not in decision['withdrawn']]
    allowed = {row['id'] for row in active}
    for row in active:
        row['see'] = [link for link in row['see'] if link in allowed]
        row.pop('packetRevision', None)
    return active


def release(pins, readings):
    raw = (pins / 'cosmos.json').read_bytes()
    decision = json.loads((pins / 'cosmos-release.json').read_bytes())
    if hashlib.sha256(raw).hexdigest() != decision['accepted']:
        raise ValueError('Unreviewed Cosmos revision')
    data = json.loads(raw)
    if data['version'] != 1:
        raise ValueError('Unsupported Cosmos schema')
    edition, = [e for e in readings.editions if e.source.id == data['edition']
                and e.source.snapshot == data['snapshot']]
    rows = data['items']
    rows.extend(supplement(pins, data))
    ids = {row['id'] for row in rows}
    if len(ids) != len(rows) or not ids:
        raise ValueError('Ambiguous connection')
    figures = set()
    if any('figure' in row for row in rows):
        searches = json.loads((pins / 'layers.json').read_bytes())['searches']
        figures = {key for key, kind, *_ in searches if kind in ('persons', 'revelation')}
    for row in rows:
        if 'figure' in row and (row['figure'] not in figures or not row['readings']
                                or not row['citation'] or not row['source']):
            raise ValueError('Unresolved figure or missing evidence')
        if (row['revision'] in decision['withdrawn'] or not set(row['see']) <= ids
                or (row['source'] and not row['source'].startswith('https://'))):
            raise ValueError('Unavailable witness')
        row['passages'] = []
        for label, code, chapter, start, end in row.pop('readings'):
            book, = [b for b in edition.books if b.code == code]
            ch, = [c for c in book.chapters if c.label == chapter]
            first, = [i for i, v in enumerate(ch.verses) if v.label == start]
            last, = [i for i, v in enumerate(ch.verses) if v.label == end]
            verses = ch.verses[first:last+1]
            if not verses or any(v.kind != 'text' for v in verses):
                raise ValueError('Unresolved range '+label)
            parts = ['#v1', edition.source.id, edition.source.snapshot]
            if first == last:
                parts.extend(['v', verses[0].id])
            else:
                parts.extend(['r', verses[0].id, verses[-1].id])
            row['passages'].append([label, '/'.join(parts), [v.id for v in verses]])
        for span in row['words']:
            for label, href in span:
                if not re.fullmatch(r'#w1/[a-f0-9]{64}/[^/]+/\d+/[a-f0-9]{24}', href):
                    raise ValueError('Invalid word route')
    return desert(pins, contemplative(pins, data))


def catalogue_digest(rows):
    raw = json.dumps(rows, sort_keys=True, ensure_ascii=False, separators=(',', ':'))
    return hashlib.sha256(raw.encode()).hexdigest()


def contemplative(pins, data):
    """Bind the approved paths to the exact released Scripture and witness set."""
    decision = json.loads((pins / 'contemplative-release.json').read_bytes())
    raw = (pins / 'contemplative.json').read_bytes()
    if decision['version'] != 1 or hashlib.sha256(raw).hexdigest() != decision['accepted']:
        raise ValueError('Unreviewed contemplative catalogue')
    overlay = json.loads(raw)
    if (overlay['version'] != 1 or data['snapshot'] != overlay['snapshot']
            or catalogue_digest(data['items']) != overlay['base']):
        raise ValueError('Review the changed witness set before extending it')
    rows = [dict(row, **overlay['links'].get(row['id'], {})) for row in data['items']]
    rows.extend(overlay['items'])
    ids = {row['id'] for row in rows}
    if (len(ids) != len(rows) or catalogue_digest(rows) != decision['published']
            or {r['revision'] for r in rows if 'reflection' in r} != set(decision['evidence'])):
        raise ValueError('Changed writer or reading decisions')
    withdrawn = set(decision['withdrawn'])
    for row in rows:
        if (row['revision'] in withdrawn or not set(row['see']) <= ids
                or not set(row.get('routes', {})) <= set(row['see'])):
            raise ValueError('Withdrawn or unresolved connection')
    return {**data, 'items': rows}


def desert(pins, data):
    decision = pins / 'desert-release.json'
    if not decision.exists():
        return data
    record = json.loads(decision.read_bytes())
    raw = (pins / 'desert.json').read_bytes()
    if record['version'] != 1 or hashlib.sha256(raw).hexdigest() != record['accepted']:
        raise ValueError('Unreviewed desert catalogue')
    delta = json.loads(raw)
    if (delta['version'] != 1 or delta['status'] != 'approved'
            or data['snapshot'] != delta['snapshot']
            or catalogue_digest(data['items']) != delta['base']):
        raise ValueError('Review the changed desert witness set')
    parents = {c['id'] for c in data['items']}
    if not set(delta['links']) <= parents:
        raise ValueError('Unknown desert parent')
    rows = []
    for c in data['items']:
        patch = delta['links'].get(c['id'], {})
        if (set(patch) - {'see', 'routes'} or not set(c['see']) <= set(patch.get('see', c['see']))):
            raise ValueError('Invalid desert link update')
        rows.append(dict(c, **patch))
    rows.extend(delta['items'])
    index = {r['id']: r for r in rows}
    if (len(index) != len(rows) or catalogue_digest(rows) != record['published']
            or {r['revision'] for r in delta['items']} != set(record['evidence'])):
        raise ValueError('Changed desert decisions')
    withdrawn = set(record['withdrawn'])
    for c in rows:
        if (c['revision'] in withdrawn or not set(c['see']) <= index.keys()
                or not set(c.get('routes', {})) <= set(c['see'])):
            raise ValueError('Withdrawn or unresolved desert link')
    for c in delta['items']:
        if (any(c['id'] not in index[k]['see'] for k in c['see'])
                or catalogue_digest({k: v for k, v in c.items() if k != 'revision'}) != c['revision']):
            raise ValueError('Changed desert record')
    return dict(data, items=rows)
