CREATE TABLE sources (
    id TEXT PRIMARY KEY NOT NULL
);
CREATE TABLE snapshots (
    id TEXT PRIMARY KEY NOT NULL,
    source_id TEXT NOT NULL REFERENCES sources(id),
    manifest TEXT NOT NULL CHECK(json_valid(manifest)),
    adapter TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(source_id, manifest, adapter)
);
CREATE TABLE acquisitions (
    id INTEGER PRIMARY KEY,
    snapshot_id TEXT NOT NULL REFERENCES snapshots(id),
    retrieved_at TEXT NOT NULL,
    mode TEXT NOT NULL CHECK(mode IN ('local','download'))
);
CREATE TABLE books (
    snapshot_id TEXT NOT NULL REFERENCES snapshots(id),
    code TEXT NOT NULL,
    position INTEGER NOT NULL CHECK(position >= 0),
    PRIMARY KEY(snapshot_id,code),
    UNIQUE(snapshot_id,position)
);
CREATE TABLE segments (
    snapshot_id TEXT NOT NULL,
    book TEXT NOT NULL,
    id TEXT NOT NULL,
    chapter TEXT NOT NULL,
    label TEXT NOT NULL,
    position INTEGER NOT NULL CHECK(position >= 0),
    body TEXT NOT NULL,
    PRIMARY KEY(snapshot_id,id),
    FOREIGN KEY(snapshot_id,book) REFERENCES books(snapshot_id,code),
    UNIQUE(snapshot_id,book,position),
    UNIQUE(snapshot_id,book,chapter,label)
);
CREATE TABLE passages (
    id TEXT PRIMARY KEY NOT NULL
);
-- Candidate alignment only. Local reading order belongs to the segment.
CREATE TABLE alignment_spans (
    passage_id TEXT NOT NULL REFERENCES passages(id),
    snapshot_id TEXT NOT NULL,
    ordinal INTEGER NOT NULL CHECK(ordinal >= 0),
    segment_id TEXT NOT NULL,
    first_token INTEGER CHECK(first_token >= 0),
    after_token INTEGER,
    CHECK ((first_token IS NULL AND after_token IS NULL) OR
           (first_token IS NOT NULL AND after_token IS NOT NULL AND after_token > first_token)),
    FOREIGN KEY(snapshot_id,segment_id) REFERENCES segments(snapshot_id,id),
    PRIMARY KEY(passage_id,snapshot_id,ordinal)
);
CREATE INDEX alignment_by_segment ON alignment_spans(snapshot_id,segment_id);
CREATE TABLE inventories (
    snapshot_id TEXT PRIMARY KEY NOT NULL REFERENCES snapshots(id),
    report TEXT NOT NULL CHECK(json_valid(report))
);
