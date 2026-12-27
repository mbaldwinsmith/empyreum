"""Run with python dev/check-connections.py. No private catalogue required."""
import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace as Struct

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'pipeline'))
from empyreum.cosmos_release import release


class Projection(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.pins = Path(folder.name)
        self.row = dict(id='a', revision='test', see=[], words=[], source='',
                        readings=[['Example 3:2–4', 'EX', '3', '2', '4']])
        self.data = dict(version=1, edition='demo', snapshot='r1', items=[self.row])
        self.verses = [Struct(id=f'v{i}', label=str(i), kind='text') for i in range(1, 6)]
        chapter = Struct(label='3', verses=self.verses)
        book = Struct(code='EX', chapters=[chapter])
        edition = Struct(source=Struct(id='demo', snapshot='r1'), books=[book])
        self.readings = Struct(editions=[edition])
        self.write()

    def write(self, withdrawn=()):
        raw = json.dumps(self.data).encode()
        pin = dict(accepted=hashlib.sha256(raw).hexdigest(), withdrawn=withdrawn)
        (self.pins / 'cosmos.json').write_bytes(raw)
        (self.pins / 'cosmos-release.json').write_text(json.dumps(pin))

    def test_middle_verse_has_a_return_path(self):
        item = release(self.pins, self.readings)['items'][0]
        self.assertEqual(item['passages'][0][1:], ['#v1/demo/r1/r/v2/v4', ['v2','v3','v4']])

    def test_edited_document(self):
        (self.pins / 'cosmos.json').write_bytes(b'{}')
        with self.assertRaises(ValueError):
            release(self.pins, self.readings)

    def test_withdrawal(self):
        self.write(['test'])
        with self.assertRaises(ValueError):
            release(self.pins, self.readings)

    def test_missing_neighbour(self):
        self.row['see'].append('missing')
        self.write()
        with self.assertRaises(ValueError):
            release(self.pins, self.readings)

    def test_unreadable_range(self):
        self.verses[2].kind = 'publisher-note'
        with self.assertRaises(ValueError):
            release(self.pins, self.readings)

    def test_figure_requires_exact_identity_and_evidence(self):
        (self.pins / 'layers.json').write_text(json.dumps(dict(
            searches=[['person', 'persons', 'Example', []], ['theme', 'theme', 'Example', []]])))
        self.row.update(figure='person', source='https://example.org', citation='Section 1')
        self.write()
        self.assertEqual(release(self.pins, self.readings)['items'][0]['figure'], 'person')
        for field, value in [('figure', 'theme'), ('figure', 'Example'), ('citation', ''), ('readings', [])]:
            original = self.row[field]
            self.row[field] = value
            self.write()
            with self.assertRaises(ValueError):
                release(self.pins, self.readings)
            self.row[field] = original

    def test_changed_source(self):
        self.data['snapshot'] = 'r2'
        self.write()
        with self.assertRaises(ValueError):
            release(self.pins, self.readings)


if __name__ == '__main__':
    unittest.main()
