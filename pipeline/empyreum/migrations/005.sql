-- Fingerprints are cache keys only. Stable segment IDs remain opaque.
CREATE TABLE book_inputs (
    snapshot_id TEXT NOT NULL, book TEXT NOT NULL,
    pair TEXT NOT NULL, reused_from TEXT REFERENCES snapshots(id),
    PRIMARY KEY(snapshot_id,book),
    FOREIGN KEY(snapshot_id,book) REFERENCES books(snapshot_id,code)
);
CREATE TABLE import_changes (
    previous TEXT NOT NULL REFERENCES snapshots(id),
    current TEXT NOT NULL REFERENCES snapshots(id),
    kind TEXT NOT NULL,
    item TEXT NOT NULL,
    PRIMARY KEY(previous,current,kind,item)
);
