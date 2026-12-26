"""Narrow handoff between a private review ledger and reproducible public builds."""

import hashlib
import json

from pydantic import BaseModel, ConfigDict, Field


def fingerprint(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


class PublicClaim(BaseModel):
    model_config = ConfigDict(
        extra="forbid", str_strip_whitespace=True, str_min_length=1
    )
    revision: str = Field(pattern="^[0-9a-f]{64}$")
    origin: str
    target: str
    verb: str
    wording: str
    credit: str
    citation: str = Field(pattern=r"^https://[a-zA-Z0-9.-]+/\S*$")
    terms: str


def addresses(bundle):
    return {
        (e.source.snapshot, b.code, c.label, v.label): v.id
        for e in bundle.editions
        for b in e.books
        for c in b.chapters
        for v in c.verses
        if v.kind == "text"
    }


def prepare(db, bundle, revision, *, credit, citation, terms):
    """Local only. Resolve import-local IDs against the exact issued snapshots."""
    row = db.execute(
        """SELECT r.verb, r.wording, e.basis, e.origin_snapshot, e.origin,
        e.target_snapshot, e.target FROM review_status s
        JOIN revisions r ON r.id=s.id JOIN evidence e ON e.id=r.evidence_id
        WHERE s.id=? AND s.latest AND s.current_sources AND s.state='approved'""",
        (revision,),
    ).fetchone()
    if not row:
        raise ValueError("No current approved revision")
    issued = addresses(bundle)

    def resolve(snapshot, local):
        address = db.execute(
            """SELECT book,chapter,label FROM segments
            WHERE snapshot_id=? AND id=? AND body<>''""",
            (snapshot, local),
        ).fetchone()
        if not address or (snapshot, *address) not in issued:
            raise ValueError("Endpoint outside public readings")
        return issued[snapshot, *address]

    return PublicClaim(
        revision=fingerprint([revision, *row]),
        origin=resolve(*row[3:5]),
        target=resolve(*row[5:7]),
        verb=row[0],
        wording=row[1],
        credit=credit,
        citation=citation,
        terms=terms,
    ).model_dump()


def release(records, policy, endpoints):
    """The public builder reads no private database tables or unlisted records."""
    if set(policy) != {"version", "cleared", "withdrawn"} or policy["version"] != 1:
        raise ValueError("Invalid release policy")
    if not isinstance(records, list) or not isinstance(policy["withdrawn"], list):
        raise ValueError("Invalid release records")
    approved = policy["cleared"]
    result = {}
    for raw in records:
        claim = PublicClaim.model_validate(raw)
        key = claim.revision
        if (
            key in result
            or key in policy["withdrawn"]
            or approved.get(key) != fingerprint(raw)
            or not {claim.origin, claim.target} <= endpoints
        ):
            raise ValueError("Uncleared, repeated or withdrawn connection")
        result[key] = claim.model_dump()
    if set(result) != set(approved):
        raise ValueError("Incomplete release")
    return list(result.values())


def thread_data(pins, endpoints, catalogue):
    records = json.loads((pins / "claims.json").read_bytes())
    policy = json.loads((pins / "editorial.json").read_bytes())
    claims = release(records, policy, endpoints)
    # Ordinal edge identifiers are meaningful only inside this exact graph.
    graph = [[e["index"], e["references"], e["parallels"]] for e in catalogue]
    return {"release": fingerprint([graph, claims]), "claims": claims}
