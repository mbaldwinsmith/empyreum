"""Local reading copies only. This command does not create publication artefacts."""

import argparse
import hashlib
import json
import re
import sqlite3
from contextlib import closing
from itertools import groupby
from pathlib import Path
from typing import Annotated, Literal
from zipfile import ZipFile

from pydantic import Field, TypeAdapter, model_validator

from .acquire import ADAPTER
from .catalogue import Public, Source, String
from .registry import Edition, Name, load_registry
from .search import verify_index

ROOT = Path(__file__).resolve().parents[2]
SCHEMA = ROOT / "contracts/bundle.v1.json"
Language = Annotated[str, Field(pattern=r"^[a-z]{2,3}(-[A-Za-z0-9]+)*$")]
Direction = Literal["ltr", "rtl"]


class Verse(Public):
    id: str = Field(pattern=r"^segment:[A-Za-z0-9][A-Za-z0-9._-]*$")
    label: String
    kind: Literal["text", "publisher-note"]
    text: String


class Chapter(Public):
    label: String
    verses: list[Verse] = Field(min_length=1)


class Book(Public):
    code: String
    name: String
    aliases: list[String]
    chapters: list[Chapter] = Field(min_length=1)


class Description(Public):
    title: String
    language: Language
    direction: Direction
    notice: String


class Profile(Description):
    source: Name
    aliases: dict[Name, list[String]] = Field(default_factory=dict)


class ReadingEdition(Description):
    source: Source
    books: list[Book] = Field(min_length=1)


def distinct(values, field):
    seen = set()
    for value in values:
        if value in seen:
            raise ValueError(f"Duplicate {field}")
        seen.add(value)


class Bundle(Public):
    format: Literal["empyreum.readings.v1"]
    editions: list[ReadingEdition] = Field(min_length=1)

    @model_validator(mode="after")
    def identities(self):
        distinct((e.source.id for e in self.editions), "edition")
        for edition in self.editions:
            distinct((b.code for b in edition.books), "book code")
            distinct((b.name for b in edition.books), "book name")
            distinct(
                (v.id for b in edition.books for c in b.chapters for v in c.verses),
                "segment ID",
            )
            for book in edition.books:
                distinct((c.label for c in book.chapters), "chapter")
                for chapter in book.chapters:
                    distinct((v.label for v in chapter.verses), "verse")
        return self


def schema_text():
    schema = Bundle.model_json_schema()
    schema["$schema"] = "https://json-schema.org/draft/2020-12/schema"
    return json.dumps(schema, indent=2, sort_keys=True) + "\n"


def verse(db, key, row):
    sid, _, label, body = row
    if body:
        return Verse(id=sid, label=label, kind="text", text=body)
    # Only an otherwise empty address may display its publisher's note.
    note = "\n".join(
        r[0]
        for r in db.execute(
            "SELECT body FROM notes WHERE snapshot_id=? AND segment_id=? ORDER BY ordinal",
            (key, sid),
        )
    )
    return Verse(id=sid, label=label, kind="publisher-note", text=note)


def read_book(db, key, code, name, expected):
    aliases = [
        a
        for (a,) in db.execute(
            "SELECT alias FROM book_aliases WHERE snapshot_id=? AND book=? ORDER BY alias",
            (key, code),
        )
    ]
    if name not in aliases:
        raise ValueError(f"Unrecognised book title for {code}")
    rows = db.execute(
        "SELECT id,chapter,label,body FROM segments WHERE snapshot_id=? AND book=? ORDER BY position",
        (key, code),
    )
    chapters = [
        Chapter(label=label, verses=[verse(db, key, row) for row in group])
        for label, group in groupby(rows, lambda r: r[1])
    ]
    if sum(len(c.verses) for c in chapters) != expected:
        raise ValueError(f"Incomplete text for {code}")
    return Book(code=code, name=name, aliases=aliases, chapters=chapters)


def export_edition(db, store: Path, profile: Profile, edition: Edition):
    row = db.execute(
        """
        SELECT a.snapshot_id,s.manifest,s.adapter,i.report FROM active_snapshots a
        JOIN snapshots s ON s.id=a.snapshot_id AND a.source_id=s.source_id
        JOIN inventories i ON i.snapshot_id=s.id WHERE a.source_id=?""",
        (edition.id,),
    ).fetchone()
    if not row or json.loads(row[1]) != edition.model_dump() or row[2] != ADAPTER:
        raise ValueError(f"Reimport {edition.id} from the current pins")
    key, _, _, raw = row
    report = json.loads(raw)
    expected = report["usfm"]["expected"]
    checks = dict(
        db.execute(
            """SELECT book,stored FROM book_checks
        WHERE snapshot_id=? AND expected=stored AND error IS NULL""",
            (key,),
        )
    )
    order = [
        b
        for (b,) in db.execute(
            "SELECT code FROM books WHERE snapshot_id=? ORDER BY position", (key,)
        )
    ]
    if (
        report["problems"]
        or expected != report["usfx"]["expected"]
        or checks != expected
        or set(order) != set(expected)
    ):
        raise ValueError(f"Incomplete inventory for {edition.id}")
    if profile.aliases.keys() - expected.keys():
        raise ValueError("Unknown book in alias profile")
    members = {
        f["books"][0]["code"]: f["name"]
        for f in report["usfm"]["files"]
        if f["kind"] == "scripture"
    }
    archive = store / "archives" / edition.usfm.sha256
    with archive.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != edition.usfm.sha256:
            raise ValueError("Damaged book title source")
    books = []
    with ZipFile(archive) as z:
        for code in order:
            usfm = z.read(members[code]).decode("utf-8-sig")
            # Preserve the publisher's short book title and the entire alias set.
            title = re.search(r"(?m)^\\toc2[ \t]+(.+)$", usfm) or re.search(
                r"(?m)^\\h[ \t]+(.+)$", usfm
            )
            name = " ".join(title[1].split()) if title else code
            book = read_book(db, key, code, name, expected[code])
            book.aliases.extend(profile.aliases.get(code, []))
            books.append(book)
    verify_index(db, key)
    return ReadingEdition(
        **profile.model_dump(exclude={"source", "aliases"}),
        source=Source(id="edition:" + edition.id, snapshot=key, credit=edition.credit),
        books=books,
    )


def build(store, profiles, register):
    with closing(
        sqlite3.connect(
            (store / "catalogue.sqlite").resolve().as_uri() + "?mode=ro", uri=True
        )
    ) as db:
        db.execute("BEGIN")
        return Bundle(
            format="empyreum.readings.v1",
            editions=[
                export_edition(db, store, p, register[p.source]) for p in profiles
            ],
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--schema", action="store_true")
    parser.add_argument("--store", type=Path, default=ROOT / ".local")
    parser.add_argument(
        "--profiles", type=Path, default=ROOT / "sources/reading-editions.json"
    )
    parser.add_argument("--register", type=Path, default=ROOT / "sources/editions.json")
    args = parser.parse_args()
    if args.schema:
        SCHEMA.write_text(schema_text(), encoding="utf-8")
        return
    if args.store.resolve().is_relative_to((ROOT / "web").resolve()):
        raise ValueError("Choose a private directory outside the public web build")
    profiles = TypeAdapter(list[Profile]).validate_json(args.profiles.read_bytes())
    bundle = build(args.store, profiles, load_registry(args.register))
    data = bundle.model_dump_json().encode()
    if len(data) > 24 * 1024 * 1024:
        raise ValueError("Bundle exceeds 24 MiB. Use fewer editions per profile file.")
    dest = args.store / "Empyreum-Readings.json"
    tmp = dest.with_suffix(".tmp")
    tmp.write_bytes(data)
    tmp.replace(dest)
    for ed in bundle.editions:
        print(
            ed.title,
            len(ed.books),
            "books",
            sum(len(c.verses) for b in ed.books for c in b.chapters),
            "records",
        )
    print(dest, len(data), "bytes")


if __name__ == "__main__":
    main()
