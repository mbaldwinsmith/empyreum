"""Private, local review of revision-specific connections between readings."""

import argparse
import json
import sqlite3
from contextlib import closing
from pathlib import Path

from .database import connect, migrate

VERBS = ("quotes", "refers to", "is sung at", "comments on", "interprets as")
ACTIONS = ("approve", "defer", "decline", "withdraw")


def endpoint(db, address):
    parts = address.split("/")
    if len(parts) != 4:
        raise ValueError("Use source/book/chapter/verse with the native book code")
    row = db.execute(
        """SELECT snapshot_id,id FROM segments JOIN active_snapshots USING(snapshot_id)
        WHERE source_id=? AND book=? AND chapter=? AND label=? AND body<>''""",
        parts,
    ).fetchone()
    if not row:
        raise ValueError("No running text at this active address")
    return tuple(row)


def get(db, revision):
    row = db.execute("SELECT * FROM review_status WHERE id=?", (revision,)).fetchone()
    if not row:
        raise ValueError("Unknown revision")
    return dict(row)


def fields(db, revision):
    row = db.execute(
        """SELECT r.id,r.author,r.verb,r.wording,r.created,e.basis,e.origin,e.origin_snapshot,e.target,e.target_snapshot FROM revisions r
        JOIN evidence e ON r.evidence_id=e.id WHERE r.id=?""",
        (revision,),
    ).fetchone()
    if not row:
        raise ValueError("Unknown revision")
    value = dict(row)
    for side in ("origin", "target"):
        snapshot = value[side + "_snapshot"]
        anchor = db.execute(
            """SELECT source_id,manifest,book,chapter,label,position FROM segments s
            JOIN snapshots h ON h.id=s.snapshot_id WHERE s.snapshot_id=? AND s.id=?""",
            (snapshot, value[side]),
        ).fetchone()
        context = db.execute(
            """SELECT chapter,label,body,id FROM segments WHERE snapshot_id=? AND book=?
            AND position BETWEEN ? AND ? ORDER BY position""",
            (snapshot, anchor["book"], anchor["position"] - 1, anchor["position"] + 1),
        )
        value[side + "_context"] = {
            "address": "/".join(
                anchor[k] for k in ("source_id", "book", "chapter", "label")
            ),
            "credit": json.loads(anchor["manifest"])["credit"],
            "lines": [dict(r) for r in context],
        }
    return value


def inspect(db, revision):
    info = get(db, revision)
    history = []
    for (rid,) in db.execute(
        "SELECT id FROM revisions WHERE assertion_id=? AND id<=? ORDER BY id",
        (info["assertion_id"], revision),
    ):
        actions = [
            dict(r)
            for r in db.execute(
                "SELECT * FROM decisions WHERE revision=? ORDER BY id", (rid,)
            )
        ]
        withdrawn = db.execute(
            "SELECT * FROM withdrawals WHERE revision=?", (rid,)
        ).fetchone()
        history.append(
            {
                "revision": rid,
                "decisions": actions,
                "withdrawal": dict(withdrawn) if withdrawn else None,
            }
        )
    return {
        **info,
        "before": fields(db, history[-2]["revision"]) if len(history) > 1 else None,
        "after": fields(db, revision),
        "history": history,
    }


def require(value):
    if not value or not value.strip():
        raise ValueError(
            "Provide non-blank wording, evidence and attribution or editor and reason"
        )
    return value


def propose(db, args):
    prior = {}
    if args.command == "revise":
        info = get(db, args.revision)
        if not info["latest"]:
            raise ValueError("Revise the latest revision")
        assertion = info["assertion_id"]
        prior = fields(db, args.revision)
    else:
        assertion = db.execute("INSERT INTO assertions DEFAULT VALUES").lastrowid
    values = {}
    for name in ("author", "verb", "wording", "basis"):
        arg = getattr(args, name)
        values[name] = require(prior.get(name) if arg is None else arg)
    for name in ("origin", "target"):
        address = getattr(args, name)
        if address is None and prior:
            address = prior[name + "_context"]["address"]
            if endpoint(db, address) != (prior[name + "_snapshot"], prior[name]):
                raise ValueError(f"Source changed. Specify --{name} explicitly")
        values[name + "_snapshot"], values[name] = endpoint(db, require(address))
    if prior and all(prior[k] == v for k, v in values.items()):
        raise ValueError("No change to review")
    evidence = db.execute(
        """INSERT INTO evidence(origin_snapshot,origin,target_snapshot,target,basis)
        VALUES(:origin_snapshot,:origin,:target_snapshot,:target,:basis)""",
        values,
    ).lastrowid
    return db.execute(
        """INSERT INTO revisions(assertion_id,evidence_id,author,verb,wording)
        VALUES(?,?,?,?,?)""",
        (assertion, evidence, values["author"], values["verb"], values["wording"]),
    ).lastrowid


def decide(db, args):
    row = get(db, args.revision)
    params = (args.revision, require(args.editor), require(args.reason))
    if args.command == "withdraw":
        if row["state"] != "approved":
            raise ValueError("Only an approved revision can be withdrawn")
        db.execute(
            "INSERT INTO withdrawals(revision,editor,reason) VALUES(?,?,?)", params
        )
    else:
        if (
            not row["latest"]
            or not row["current_sources"]
            or row["state"] not in ("pending", "deferred")
        ):
            raise ValueError("Decision needs a pending or deferred current revision")
        db.execute(
            "INSERT INTO decisions(revision,editor,reason,action) VALUES(?,?,?,?)",
            (*params, args.command),
        )
    return args.revision


def execute(db, args):
    db.row_factory = sqlite3.Row
    with db:
        if args.command == "changes":
            return [
                {**dict(r), "item": json.loads(r["item"])}
                for r in db.execute(
                    """SELECT c.* FROM import_changes c
                    JOIN active_snapshots a ON a.snapshot_id=c.current
                    ORDER BY c.current,c.previous,c.kind,c.item"""
                )
            ]
        if args.command == "list":
            return [
                dict(r)
                for r in db.execute(
                    "SELECT * FROM review_status WHERE latest ORDER BY id"
                )
            ]
        if args.command == "show":
            return inspect(db, args.revision)
        db.execute("BEGIN IMMEDIATE")
        rid = decide(db, args) if args.command in ACTIONS else propose(db, args)
        return inspect(db, rid)


def parser():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "--store", type=Path, default=Path(__file__).resolve().parents[2] / ".local"
    )
    commands = p.add_subparsers(dest="command", required=True)
    commands.add_parser("list")
    commands.add_parser("changes")
    for name in ("show", "propose", "revise", *ACTIONS):
        sub = commands.add_parser(name)
        if name != "propose":
            sub.add_argument("revision", type=int)
        if name in ACTIONS:
            sub.add_argument("--editor", required=True)
            sub.add_argument("--reason", required=True)
        if name in ("propose", "revise"):
            for field in ("author", "wording", "basis", "origin", "target", "verb"):
                sub.add_argument(
                    "--" + field,
                    required=name == "propose",
                    choices=VERBS if field == "verb" else None,
                )
    return p


def main():
    p = parser()
    args = p.parse_args()
    path = (args.store / "catalogue.sqlite").resolve()
    if not path.is_file() or path.is_relative_to(
        Path(__file__).resolve().parents[2] / "web"
    ):
        p.error("Use an existing private import store outside web")
    try:
        with closing(connect(path)) as db:
            migrate(db)
            print(json.dumps(execute(db, args), indent=2, ensure_ascii=False))
    except (ValueError, sqlite3.Error) as exc:
        p.error(str(exc))


if __name__ == "__main__":
    main()
