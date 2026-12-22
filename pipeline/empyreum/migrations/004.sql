-- Derived search projections. Restrict interactive lookup to active snapshots.
CREATE VIRTUAL TABLE segment_search USING fts5(
    snapshot_id UNINDEXED, segment_id UNINDEXED, body,
    tokenize='unicode61 remove_diacritics 0'
);
CREATE TABLE lookup_names (
    snapshot_id TEXT NOT NULL,
    name TEXT NOT NULL,
    book TEXT NOT NULL,
    PRIMARY KEY(snapshot_id,name,book),
    FOREIGN KEY(snapshot_id,book) REFERENCES books(snapshot_id,code)
);
CREATE TABLE neighbours (
    snapshot_id TEXT NOT NULL,
    origin TEXT NOT NULL,
    target TEXT NOT NULL,
    book TEXT NOT NULL,
    ordinal INTEGER NOT NULL,
    part INTEGER NOT NULL,
    PRIMARY KEY(snapshot_id,origin,target,book,ordinal,part),
    FOREIGN KEY(snapshot_id,origin) REFERENCES segments(snapshot_id,id),
    FOREIGN KEY(snapshot_id,target) REFERENCES segments(snapshot_id,id),
    FOREIGN KEY(snapshot_id,book,ordinal,part)
      REFERENCES note_links(snapshot_id,book,ordinal,part) ON DELETE CASCADE
);
CREATE INDEX reverse_neighbours ON neighbours(snapshot_id,target,origin);
CREATE TABLE auxiliary_notes (
    snapshot_id TEXT NOT NULL REFERENCES snapshots(id),
    book TEXT NOT NULL,
    ordinal INTEGER NOT NULL,
    markup TEXT NOT NULL,
    PRIMARY KEY(snapshot_id,book,ordinal)
);
