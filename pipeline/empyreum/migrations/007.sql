-- Private research only. The web exporter has no path into these tables.
CREATE TABLE witnesses (
    id TEXT PRIMARY KEY, witness TEXT NOT NULL CHECK(json_valid(witness))
);
CREATE TABLE investigations (
    id INTEGER PRIMARY KEY,
    previous INTEGER UNIQUE REFERENCES investigations(id),
    proposal TEXT NOT NULL CHECK(json_valid(proposal)),
    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE readings_independent (
    task INTEGER PRIMARY KEY REFERENCES investigations(id),
    report TEXT NOT NULL CHECK(json_valid(report)),
    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE critiques (
    task INTEGER PRIMARY KEY REFERENCES readings_independent(task),
    report TEXT NOT NULL CHECK(json_valid(report)),
    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
