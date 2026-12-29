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
    return data
