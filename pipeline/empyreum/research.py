"""Private blind verification. Give each reviewer only their exported packet."""

import argparse
import hashlib
import json
import sqlite3
import sys
from contextlib import closing
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from .database import connect, migrate
from .review import VERBS, endpoint, require

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class Input(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")


class Witness(Input):
    kind: Literal["Fathers", "liturgy"]
    edition: Text
    locator: Text
    attribution: Text
    context: Text
    trail: Text
    intermediary: str = ""


class Proposal(Input):
    researcher: Text
    origin: Text
    target: Text
    verb: Text
    claim: Text
    evidence: Text
    alternative: Text
    uncertainty: Text
    indexes: list[Text] = Field(default_factory=list)


class Reading(Input):
    verifier: Text
    origin_quote: str
    target_quote: str
    reading: Text
    speaker: Text
    attribution: Text
    numbering: Text
    indirect: bool
    missing: bool


class Critique(Input):
    critic: Text
    objection: Text
    wording: Text
    result: Literal["revise", "reject", "escalate", "submit"]
    reason: Text


def put(db, record):
    data = json.dumps(record, ensure_ascii=False, sort_keys=True)
    sid = "witness:" + hashlib.sha256(data.encode()).hexdigest()
    # A repeat run over an existing queue should also work on a read-only copy.
    old = db.execute("SELECT witness FROM witnesses WHERE id=?", (sid,)).fetchone()
    if old is None:
        db.execute("INSERT INTO witnesses VALUES (?,?)", (sid, data))
    elif old[0] != data:
        raise ValueError("Stored witness no longer matches its identity")
    return sid


def witness(db, sid):
    row = db.execute("SELECT witness FROM witnesses WHERE id=?", (sid,)).fetchone()
    if not row:
        raise ValueError("Unknown witness ID")
    result = json.loads(row[0])
    if result["kind"] == "Scripture" and list(endpoint(db, result["locator"])) != [
        result["snapshot"],
        result["segment"],
    ]:
        raise ValueError("Source changed. Register the current witness.")
    return result


def investigate(db, command, task=None, data=None):
    if command == "register":
        return put(db, Witness.model_validate(data).model_dump())
    if command == "scripture":
        address = require(data["address"])
        snapshot, sid = endpoint(db, address)
        manifest, body = db.execute(
            """SELECT manifest,body FROM snapshots s JOIN segments v
        ON v.snapshot_id=s.id WHERE s.id=? AND v.id=?""",
            (snapshot, sid),
        ).fetchone()
        return put(
            db,
            dict(
                kind="Scripture",
                edition=json.loads(manifest)["credit"],
                locator=address,
                snapshot=snapshot,
                segment=sid,
                context=body,
                trail=snapshot,
                intermediary="",
            ),
        )
    if command in ("propose", "revise"):
        p = Proposal.model_validate(data)
        if p.verb not in VERBS:
            raise ValueError("Unknown verb")
        for sid in [p.origin, p.target, *p.indexes]:
            witness(db, sid)
        previous = None
        if command == "revise":
            row = db.execute(
                "SELECT proposal FROM investigations JOIN critiques ON id=task WHERE id=?",
                (task,),
            ).fetchone()
            if not row or json.loads(row[0]) == p.model_dump():
                raise ValueError("A critique and a changed proposal are required")
            previous = task
        return db.execute(
            "INSERT INTO investigations(previous,proposal) VALUES (?,?)",
            (previous, p.model_dump_json()),
        ).lastrowid

    row = db.execute(
        "SELECT proposal,previous FROM investigations WHERE id=?", (task,)
    ).fetchone()
    if not row:
        raise ValueError("Unknown research task")
    p = Proposal.model_validate_json(row[0])
    pair = [witness(db, i) for i in (p.origin, p.target)]
    if command == "packet":
        # Withhold claim, prior reviewers and proposed explanation.
        return {"task": task, "sources": pair}
    if command == "read":
        r = Reading.model_validate(data)
        if r.verifier.casefold() == p.researcher.casefold():
            raise ValueError("Use an independent verifier")
        for quote, src in zip((r.origin_quote, r.target_quote), pair, strict=True):
            if (not r.missing and not quote.strip()) or quote not in src["context"]:
                raise ValueError("Quote must occur in the registered source")
        db.execute(
            "INSERT INTO readings_independent(task,report) VALUES (?,?)",
            (task, r.model_dump_json()),
        )
    verified = db.execute(
        "SELECT report FROM readings_independent WHERE task=?", (task,)
    ).fetchone()
    if not verified:
        raise ValueError("Record an independent reading first")
    r = Reading.model_validate_json(verified[0])
    indexes = [witness(db, i) for i in p.indexes]
    flags = []
    if r.missing:
        flags.append("Missing passage")
    if r.indirect or any(s["intermediary"] for s in pair + indexes):
        flags.append("Check attribution against the original witness")
    if len({s["trail"] for s in indexes}) < len(indexes):
        flags.append("Repeated witness in indexes")
    if command == "critique":
        c = Critique.model_validate(data)
        if c.critic.casefold() in {p.researcher.casefold(), r.verifier.casefold()}:
            raise ValueError("Use an independent critic")
        if flags and c.result == "submit":
            raise ValueError("Resolve flags or escalate")
        db.execute(
            "INSERT INTO critiques(task,report) VALUES (?,?)",
            (task, c.model_dump_json()),
        )
    critique = db.execute(
        "SELECT report FROM critiques WHERE task=?", (task,)
    ).fetchone()
    return dict(
        task=task,
        previous=row[1],
        sources=pair,
        proposal=p.model_dump(),
        verification=r.model_dump(),
        flags=flags,
        critique=json.loads(critique[0]) if critique else None,
        status="human review required" if critique else "awaiting critic",
    )


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--store", type=Path, required=True)
    p.add_argument(
        "command",
        choices=[
            "register",
            "scripture",
            "propose",
            "revise",
            "packet",
            "read",
            "compare",
            "critique",
        ],
    )
    p.add_argument("task", type=int, nargs="?")
    args = p.parse_args()
    path = (args.store / "catalogue.sqlite").resolve()
    if not path.is_file() or path.is_relative_to(ROOT / "web"):
        p.error("Use an existing private import store outside web")
    try:
        data = None if args.command in ("packet", "compare") else json.load(sys.stdin)
        with closing(connect(path)) as db:
            migrate(db)
            with db:
                db.execute("BEGIN IMMEDIATE")
                result = investigate(db, args.command, args.task, data)
            print(json.dumps(result, ensure_ascii=False, indent=2))
    except (ValueError, KeyError, sqlite3.Error) as exc:
        p.error(str(exc))


ROOT = Path(__file__).resolve().parents[2]
if __name__ == "__main__":
    main()
