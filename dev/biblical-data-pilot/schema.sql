PRAGMA foreign_keys = ON;
CREATE TABLE source (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, credit TEXT NOT NULL,
  source TEXT NOT NULL, rights TEXT NOT NULL, notice TEXT NOT NULL,
  workflow TEXT NOT NULL, scope TEXT NOT NULL, download TEXT NOT NULL
);
CREATE TABLE snapshot (
  id TEXT PRIMARY KEY, source_id TEXT NOT NULL REFERENCES source,
  provenance_url TEXT NOT NULL, description TEXT NOT NULL,
  input_sha256 TEXT NOT NULL, source_json TEXT NOT NULL,
  UNIQUE(source_id,input_sha256)
);
CREATE TABLE segment (
  id INTEGER PRIMARY KEY, snapshot_id TEXT NOT NULL REFERENCES snapshot,
  book TEXT NOT NULL, chapter TEXT NOT NULL, verse TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>0), excerpt TEXT NOT NULL,
  UNIQUE(snapshot_id,book,chapter,verse), UNIQUE(snapshot_id,position)
);
CREATE TABLE passage (id TEXT PRIMARY KEY, label TEXT NOT NULL);
CREATE TABLE alignment (
  passage_id TEXT NOT NULL REFERENCES passage, segment_id INTEGER NOT NULL REFERENCES segment,
  basis TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('candidate','approved','rejected')),
  PRIMARY KEY(passage_id,segment_id)
);
CREATE INDEX segment_alignment ON alignment(segment_id);
CREATE VIEW comparison AS
SELECT p.id AS passage_id,p.label,s.id AS edition,g.book,g.chapter,g.verse,
       g.excerpt,s.credit,s.rights,s.notice,n.provenance_url,n.description,
       a.basis,a.state,n.id AS snapshot,g.position
FROM alignment a JOIN passage p ON p.id=a.passage_id
JOIN segment g ON g.id=a.segment_id JOIN snapshot n ON n.id=g.snapshot_id
JOIN source s ON s.id=n.source_id;
-- Demonstration only. In production the exporter should also check licences,
-- evidence, exact revision approval and withdrawals. Never publish the working DB.
CREATE VIEW approved_only AS SELECT * FROM comparison WHERE state='approved';

-- Editorial references have their own evidence. Target resolution is deferred
-- until the corresponding edition and chapter have been imported.
CREATE TABLE editorial_reference (
  id INTEGER PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES source,
  source_anchor TEXT NOT NULL,
  note_url TEXT NOT NULL,
  note_excerpt TEXT NOT NULL,
  target_label TEXT NOT NULL,
  target_segment INTEGER REFERENCES segment,
  kind TEXT NOT NULL CHECK(kind='edition_note_points_to'),
  state TEXT NOT NULL CHECK(state IN ('candidate','approved','rejected')),
  UNIQUE(source_id,source_anchor,note_url,target_label),
  CHECK(state <> 'approved' OR target_segment IS NOT NULL)
);
