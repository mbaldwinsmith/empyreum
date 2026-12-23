-- Private review ledger. Nothing in this migration grants publication.
CREATE TABLE assertions (
    id INTEGER PRIMARY KEY,
    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE evidence (
    id INTEGER PRIMARY KEY,
    origin_snapshot TEXT NOT NULL, origin TEXT NOT NULL,
    target_snapshot TEXT NOT NULL, target TEXT NOT NULL,
    basis TEXT NOT NULL CHECK(length(trim(basis))>0),
    FOREIGN KEY(origin_snapshot,origin) REFERENCES segments(snapshot_id,id),
    FOREIGN KEY(target_snapshot,target) REFERENCES segments(snapshot_id,id)
);
CREATE TABLE revisions (
    id INTEGER PRIMARY KEY,
    assertion_id INTEGER NOT NULL REFERENCES assertions(id),
    evidence_id INTEGER NOT NULL UNIQUE REFERENCES evidence(id),
    author TEXT NOT NULL CHECK(length(trim(author))>0),
    verb TEXT NOT NULL CHECK(verb IN ('quotes','refers to','is sung at','comments on','interprets as')),
    wording TEXT NOT NULL CHECK(length(trim(wording))>0),
    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX assertion_history ON revisions(assertion_id,id);
CREATE TABLE decisions (
    id INTEGER PRIMARY KEY,
    revision INTEGER NOT NULL REFERENCES revisions(id),
    action TEXT NOT NULL CHECK(action IN ('approve','decline','defer')),
    editor TEXT NOT NULL CHECK(length(trim(editor))>0),
    reason TEXT NOT NULL CHECK(length(trim(reason))>0),
    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX revision_history ON decisions(revision,id);
CREATE TABLE withdrawals (
    revision INTEGER PRIMARY KEY REFERENCES revisions(id),
    editor TEXT NOT NULL CHECK(length(trim(editor))>0),
    reason TEXT NOT NULL CHECK(length(trim(reason))>0),
    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE VIEW review_status AS
SELECT r.id, r.assertion_id, r.wording,
  CASE WHEN w.revision IS NOT NULL THEN 'withdrawn'
       WHEN d.action='approve' THEN 'approved'
       WHEN d.action='decline' THEN 'declined'
       WHEN d.action='defer' THEN 'deferred'
       ELSE 'pending' END AS state,
  NOT EXISTS(SELECT 1 FROM revisions newer WHERE newer.assertion_id=r.assertion_id AND newer.id>r.id) AS latest,
  (e.origin_snapshot IN (SELECT snapshot_id FROM active_snapshots)
    AND e.target_snapshot IN (SELECT snapshot_id FROM active_snapshots)) AS current_sources
FROM revisions r JOIN evidence e ON e.id=r.evidence_id
LEFT JOIN withdrawals w ON w.revision=r.id
LEFT JOIN decisions d ON d.id=(SELECT max(id) FROM decisions WHERE revision=r.id);
