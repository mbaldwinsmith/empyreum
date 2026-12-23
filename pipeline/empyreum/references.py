"""Resolve candidate targets only inside their own edition snapshot."""

import json
import re
from dataclasses import dataclass


@dataclass(frozen=True)
class Target:
    method: str
    printed: str
    first: str | None = None
    last: str | None = None


def candidates(body, targets, citations):
    # A publisher's structured tag may describe just the start of a list.
    # Keep the literal instead of inventing targets for unfamiliar syntax.
    if not targets:
        for printed in citations:
            yield Target("printed", printed)
        return
    for address, label in targets:
        match = re.fullmatch(r"([A-Za-z0-9]+)\.(\d+)\.(\d+[a-z]?)", address)
        if not match:
            yield Target("unrecognised", label)
            continue
        book, chapter, verse = match.groups()
        number = re.search(r"(\d+):([\d,a-z–-]+)[.;]?$", label)
        if (
            not number
            or chapter != number[1]
            or verse != re.split("[,–-]", number[2])[0]
        ):
            yield Target("check-print", label)
            continue
        for i, part in enumerate(number[2].rstrip(",").split(",")):
            pair = re.fullmatch(r"(\d+[a-z]?)(?:[-–](\d+[a-z]?))?", part)
            if not pair:
                yield Target("check-print", label)
                continue
            first = f"{book}.{chapter}.{pair[1]}"
            last = f"{book}.{chapter}.{pair[2] or pair[1]}"
            yield Target("list" if i else "tag", label, first, last)
        if len(targets) == 1:
            inherited = re.search(re.escape(label) + r"\s+and\s+(\d+):(\d+)\b", body)
            if inherited:
                other = f"{book}.{inherited[1]}.{inherited[2]}"
                yield Target("inherited", inherited[0], other, other)


def locate(db, snapshot, address):
    book, chapter, label = address.split(".")
    # Prefer the native printed label. Numeric pointers can also name a
    # split or bridged verse. Never silently choose between several rows.
    exact = db.execute(
        "SELECT id,position FROM segments WHERE snapshot_id=? AND book=? AND chapter=? AND label=?",
        (snapshot, book, chapter, label),
    ).fetchone()
    if not label.isdecimal():
        return [exact] if exact else []
    matches = [exact] if exact else []
    for sid, pos, printed in db.execute(
        "SELECT id,position,label FROM segments WHERE snapshot_id=? AND book=? AND chapter=? AND label GLOB '*[^0-9]*'",
        (snapshot, book, chapter),
    ):
        span = re.fullmatch(r"(\d+)(?:[a-z]+|[-–](\d+))", printed)
        if span and int(span[1]) <= int(label) <= int(span[2] or span[1]):
            matches.append((sid, pos))
    return matches


def resolve(db, key):
    """Resolve all note targets in one transaction after importing every book."""
    db.execute("DELETE FROM note_links WHERE snapshot_id=?", (key,))
    for book, ordinal, body, targets, refs in db.execute(
        "SELECT book,ordinal,body,targets,citations FROM notes WHERE snapshot_id=?",
        (key,),
    ):
        for part, c in enumerate(
            candidates(body, json.loads(targets), json.loads(refs))
        ):
            first = last = None
            state = "unparsed"
            if c.first and c.last:
                a, b = locate(db, key, c.first), locate(db, key, c.last)
                if len(a) > 1 or len(b) > 1:
                    state = "ambiguous"
                elif not a or not b:
                    state = "missing"
                elif a[0][1] > b[0][1]:
                    state = "reversed"
                else:
                    state = "located"
                    first, last = a[0][0], b[0][0]
            db.execute(
                "INSERT INTO note_links VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (
                    key,
                    book,
                    ordinal,
                    part,
                    c.method,
                    c.printed,
                    c.first,
                    c.last,
                    first,
                    last,
                    state,
                ),
            )


def apply_proposals(db, items, editions):
    """Replace the optional proposal set on active snapshots, retaining history."""
    if items.get("version") != 1 or not isinstance(items.get("mappings"), list):
        raise ValueError("Invalid mapping set")
    with db:
        for source in editions:
            db.execute(
                """DELETE FROM alignment_spans WHERE (passage_id,snapshot_id) IN
              (SELECT passage_id,snapshot_id FROM proposals JOIN active_snapshots USING(snapshot_id)
               WHERE source_id=?)""",
                (source,),
            )
            db.execute(
                "DELETE FROM proposals WHERE snapshot_id IN (SELECT snapshot_id FROM active_snapshots WHERE source_id=?)",
                (source,),
            )
        for row in items["mappings"]:
            source = row["source"]
            pid = row["passage"]
            active = db.execute(
                "SELECT snapshot_id FROM active_snapshots WHERE source_id=?", (source,)
            ).fetchone()
            if (
                source not in editions
                or not active
                or not row["segments"]
                or not row["evidence"].strip()
                or not pid.startswith("passage:")
            ):
                raise ValueError("Incomplete mapping or missing source")
            key = active[0]
            if row.get("snapshot") != key:
                raise ValueError(
                    "Proposed alignment requires renewed review for this snapshot"
                )
            db.execute("INSERT INTO passages VALUES (?) ON CONFLICT DO NOTHING", (pid,))
            db.execute(
                "INSERT INTO proposals VALUES (?,?,?)", (pid, key, row["evidence"])
            )
            for index, (book, chapter, label) in enumerate(row["segments"]):
                # The cited label is explicit here, unlike a numeric note target.
                segment = db.execute(
                    "SELECT id FROM segments WHERE snapshot_id=? AND book=? AND chapter=? AND label=?",
                    (key, book, chapter, label),
                ).fetchone()
                if segment is None:
                    raise ValueError(f"Missing proposed segment for {pid}")
                db.execute(
                    "INSERT INTO alignment_spans VALUES(?,?,?,?,NULL,NULL)",
                    (pid, key, index, segment[0]),
                )
