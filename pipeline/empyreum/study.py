"""Export private publisher-note evidence alongside an unchanged reading bundle."""

import argparse
import json
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Literal

from pydantic import TypeAdapter, model_validator

from .bundle import ROOT, Bundle, Profile, build
from .catalogue import Public, String
from .readings import differing_origins
from .registry import load_registry

SCHEMA = ROOT / "contracts/study.v1.json"


class OriginDifference(Public):
    usfm: str
    usfx: str


class Pointer(Public):
    edition: String
    origin: String
    targets: list[String]
    method: Literal["tag", "list", "inherited", "printed"]
    printed: String
    note: String
    difference: OriginDifference | None


class Study(Public):
    format: Literal["empyreum.study.v1"]
    readings: Bundle
    references: list[Pointer]

    @model_validator(mode="after")
    def check_endpoints(self):
        ids = {
            e.source.id: {v.id for b in e.books for c in b.chapters for v in c.verses}
            for e in self.readings.editions
        }
        for ref in self.references:
            valid = ids.get(ref.edition, set())
            if ref.origin not in valid or not valid.issuperset(ref.targets):
                raise ValueError("Reference outside its edition")
            if (ref.method == "printed") != (not ref.targets) or len(
                ref.targets
            ) != len(set(ref.targets)):
                raise ValueError("Invalid reference members")
        return self


def schema_text():
    schema = Study.model_json_schema()
    schema["$schema"] = "https://json-schema.org/draft/2020-12/schema"
    return json.dumps(schema, indent=2, sort_keys=True) + "\n"


def references(db, edition):
    key = edition.source.snapshot
    # Keep one ordered member list per note target, including range interiors.
    rows = db.execute(
        """
        SELECT n.segment_id,l.book,l.ordinal,l.part,l.method,l.printed,n.body,l.state,
               n.usfm_origin,n.usfx_origin
        FROM note_links l JOIN notes n USING(snapshot_id,book,ordinal)
        WHERE l.snapshot_id=? AND n.segment_id IS NOT NULL
        ORDER BY l.book,l.ordinal,l.part""",
        (key,),
    )
    for origin, book, ordinal, part, method, printed, note, state, usfm, usfx in rows:
        targets = []
        if state == "located":
            targets = [
                t
                for (t,) in db.execute(
                    """
                SELECT m.target FROM reference_members m
                JOIN segments s ON m.snapshot_id=s.snapshot_id AND s.id=m.target
                WHERE m.snapshot_id=? AND m.book=? AND m.ordinal=? AND m.part=?
                ORDER BY s.position""",
                    (key, book, ordinal, part),
                )
            ]
            if not targets:
                raise ValueError("Located target has no members")
        else:
            method = "printed"
        yield Pointer(
            edition=edition.source.id,
            origin=origin,
            targets=targets,
            method=method,
            printed=printed,
            note=note,
            difference=OriginDifference(usfm=usfm, usfx=usfx)
            if differing_origins(usfm, usfx)
            else None,
        )


def study(store, profiles, register):
    readings = build(store, profiles, register)
    with closing(
        sqlite3.connect(
            (store / "catalogue.sqlite").resolve().as_uri() + "?mode=ro", uri=True
        )
    ) as db:
        db.execute("BEGIN")
        return Study(
            format="empyreum.study.v1",
            readings=readings,
            references=[ref for e in readings.editions for ref in references(db, e)],
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", type=Path, default=ROOT / ".local")
    parser.add_argument("--schema", action="store_true")
    args = parser.parse_args()
    if args.schema:
        SCHEMA.write_text(schema_text(), encoding="utf-8")
        return
    if args.store.resolve().is_relative_to((ROOT / "web").resolve()):
        raise ValueError("Choose a private directory outside the public web build")
    profiles = TypeAdapter(list[Profile]).validate_json(
        (ROOT / "sources/reading-editions.json").read_bytes()
    )
    profiles.append(
        Profile.model_validate_json((ROOT / "sources/comparison.json").read_bytes())
    )
    result = study(args.store, profiles, load_registry(ROOT / "sources/editions.json"))
    data = result.model_dump_json().encode()
    if len(data) > 24 * 1024 * 1024:
        raise ValueError("Study exceeds the reader's 24 MiB limit")
    dest = args.store / "Empyreum-Study.json"
    tmp = dest.with_suffix(".tmp")
    tmp.write_bytes(data)
    tmp.replace(dest)
    print(
        dest,
        len(data),
        "bytes",
        len(result.references),
        "citations",
        sum(len(r.targets) for r in result.references),
        "pairs",
    )


if __name__ == "__main__":
    main()
