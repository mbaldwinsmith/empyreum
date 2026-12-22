-- All candidate evidence stays in the private database.
CREATE TABLE proposals (
    passage_id TEXT NOT NULL REFERENCES passages(id),
    snapshot_id TEXT NOT NULL REFERENCES snapshots(id),
    evidence TEXT NOT NULL,
    PRIMARY KEY(passage_id,snapshot_id)
);
CREATE TABLE note_links (
    snapshot_id TEXT NOT NULL,
    book TEXT NOT NULL,
    ordinal INTEGER NOT NULL,
    part INTEGER NOT NULL,
    method TEXT NOT NULL,
    printed TEXT NOT NULL,
    first_address TEXT,
    last_address TEXT,
    first_id TEXT,
    last_id TEXT,
    state TEXT NOT NULL CHECK(state IN ('located','ambiguous','missing','unparsed','reversed')),
    PRIMARY KEY(snapshot_id,book,ordinal,part),
    FOREIGN KEY(snapshot_id,book,ordinal) REFERENCES notes(snapshot_id,book,ordinal),
    FOREIGN KEY(snapshot_id,first_id) REFERENCES segments(snapshot_id,id),
    FOREIGN KEY(snapshot_id,last_id) REFERENCES segments(snapshot_id,id)
);
CREATE INDEX incoming_reference ON note_links(snapshot_id,first_id,last_id);
CREATE INDEX aliases_by_name ON book_aliases(snapshot_id,alias COLLATE NOCASE);
CREATE VIEW reading_order AS
SELECT s.snapshot_id, s.book, s.chapter, s.label, s.id,
       lag(s.id) OVER reading AS previous_id, lead(s.id) OVER reading AS next_id
FROM segments s JOIN books b ON b.snapshot_id=s.snapshot_id AND b.code=s.book
WINDOW reading AS (PARTITION BY s.snapshot_id ORDER BY b.position,s.position);

-- Expand only at query time. A lookup inside a range sees the original,
-- directed edge, with the exact note available for inspection.
CREATE VIEW reference_members AS
SELECT l.snapshot_id,l.book,l.ordinal,l.part,n.segment_id AS origin,member.id AS target
FROM note_links l JOIN notes n USING(snapshot_id,book,ordinal)
JOIN segments a ON a.snapshot_id=l.snapshot_id AND a.id=l.first_id
JOIN segments b ON b.snapshot_id=l.snapshot_id AND b.id=l.last_id
JOIN segments member ON member.snapshot_id=l.snapshot_id AND member.book=a.book
  AND member.position BETWEEN a.position AND b.position
WHERE l.state='located' AND a.book=b.book;
