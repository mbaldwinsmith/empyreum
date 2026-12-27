"""Recreate the online reading text from the pinned Historical Christian Faith file."""
import hashlib
import html
import json
import re
import sys
from pathlib import Path

raw = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(raw).hexdigest() != '8f27cb3acb900de5b1b499952ea1455c2179cf193af2e68bf4c501f3944dd0db':
    raise ValueError('Transcription changed. Review before importing.')
lines = raw.decode().split('<section class="notes">')[0].splitlines()[2:]
sections = []
refs = []
for line in lines:
    if line.startswith('<h2>'):
        number = int(re.match(r'<h2>§+(\d+)', line)[1])
        assert number == len(sections) + 1
        sections.append([])
        continue
    if len(sections) == 4 and line.startswith('5. For God'):
        sections.append([])
        line = line[3:]
    refs.extend(re.findall(r'<sup><a href="#fn(\d+)"', line))
    line = re.sub(r'<sup><a href="#fn(\d+)" id="r\1">\1</a></sup>', '', line)
    line = re.sub(r'<br>|</?i>', '', line)
    assert '<' not in line
    sections[-1].append(html.unescape(line).strip())
assert list(map(int, refs)) == list(range(1, 161))
assert len(sections) == 57
result = []
for i, parts in enumerate(sections, 1):
    text = ' '.join(parts)
    assert len(text) > 100
    result.append('§' + str(i))
    result.extend(re.split(r' (?=\d+\. [A-Z“"])', text))
assert result[-1].endswith('Amen.')
assert any(p.startswith('3. For He was made man') for p in result[result.index('§54'):result.index('§55')])
out = Path('sources/alpha/incarnation.json')
out.write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n', encoding='utf8')
print(hashlib.sha256(out.read_bytes()).hexdigest())
