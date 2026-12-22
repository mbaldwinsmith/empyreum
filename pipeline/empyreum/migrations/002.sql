CREATE TABLE book_checks (
    snapshot_id TEXT NOT NULL REFERENCES snapshots(id),
    book TEXT NOT NULL,
    expected INTEGER NOT NULL,
    stored INTEGER NOT NULL,
    chapters INTEGER NOT NULL,
    note_count INTEGER NOT NULL,
    empty_count INTEGER NOT NULL,
    diagnostics TEXT NOT NULL CHECK(json_valid(diagnostics)),
    error TEXT,
    PRIMARY KEY(snapshot_id,book)
);
CREATE TABLE active_snapshots (
    source_id TEXT PRIMARY KEY NOT NULL REFERENCES sources(id),
    snapshot_id TEXT NOT NULL UNIQUE REFERENCES snapshots(id)
);
CREATE TABLE notes (
    snapshot_id TEXT NOT NULL,
    book TEXT NOT NULL,
    ordinal INTEGER NOT NULL,
    segment_id TEXT,
    chapter TEXT NOT NULL,
    offset INTEGER NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('f','x')),
    body TEXT NOT NULL,
    usfm_origin TEXT NOT NULL,
    usfx_origin TEXT NOT NULL,
    targets TEXT NOT NULL CHECK(json_valid(targets)),
    citations TEXT NOT NULL CHECK(json_valid(citations)),
    PRIMARY KEY(snapshot_id,book,ordinal),
    FOREIGN KEY(snapshot_id,book) REFERENCES books(snapshot_id,code),
    FOREIGN KEY(snapshot_id,segment_id) REFERENCES segments(snapshot_id,id)
);
CREATE INDEX notes_by_segment ON notes(snapshot_id,segment_id);
CREATE TABLE book_aliases (
    snapshot_id TEXT NOT NULL,
    book TEXT NOT NULL,
    alias TEXT NOT NULL,
    PRIMARY KEY(snapshot_id,book,alias),
    FOREIGN KEY(snapshot_id,book) REFERENCES books(snapshot_id,code)
);
