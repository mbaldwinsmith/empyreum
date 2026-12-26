"""Compile release-pinned reading aids against issued text IDs, never positions alone."""

import hashlib
import json
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from .layers import compile_layers
from .profiles import compare, inventory


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Span(Record):
    name: str
    book: str
    spans: dict[str, str]
    group: bool
    unnumbered: str = ""


class Card(Record):
    id: str
    revision: str = Field(pattern=r"^[0-9a-f]{12}$")
    title: str
    body: str
    refs: list[list[str]]
    links: list[list[str]]


class Trail(Record):
    title: str
    cards: list[Card]


class Profile(Record):
    key: str
    title: str
    url: str
    status: Literal["accepted"]
    books: list[list[str]]
    aliases: dict[str, list[str]]
    appendix: list[str]
    disputed: list[str]


class Guide(Record):
    version: Literal[1]
    profiles: list[Profile]
    divisions: dict[str, dict[str, list]]
    starts: dict[str, dict[str, str]]
    series: list[Span]
    trails: list[Trail]
    credits: list[str]
    step: dict[str, str | int]


def checked(raw, pins, readings):
    if (
        pins["version"] != 1
        or hashlib.sha256(raw).hexdigest() != pins["guide"]
        or hashlib.sha256(readings).hexdigest() != pins["readings"]
    ):
        raise ValueError("Reading guide or edition pin changed")
    guide = Guide.model_validate_json(raw)
    revisions = {}
    for trail in guide.trails:
        for card in trail.cards:
            if card.id in revisions or card.revision in pins["withdrawn"]:
                raise ValueError("Duplicate or withdrawn witness")
            revisions[card.id] = card.revision
            for _, url in card.links:
                if not url.startswith("https://"):
                    raise ValueError("Invalid witness source")
    if revisions != pins["accepted"]:
        raise ValueError("Unapproved witness")
    return guide


def intervals(spec, chapters):
    columns = []
    for edition, span in spec.spans.items():
        ch, labels = span.split(":")
        first, _, last = labels.partition("-")
        verses = chapters[edition, spec.book, ch]
        a, b = verses.index(first), verses.index(last or first)
        if a > b or None in verses[a : b + 1]:
            raise ValueError("Unusable alignment interval")
        ids = verses[a : b + 1]
        columns.append(
            [
                [edition, spec.book, ch, group]
                for group in ([ids] if spec.group else [[v] for v in ids])
            ]
        )
    if len(columns) < 2:
        raise ValueError("A comparison requires two editions")
    yield from zip(*columns, strict=True)


def compile_guide(folder, bundle, paths):
    pins = json.loads((folder / "guide-release.json").read_bytes())
    guide = checked(
        (folder / "guide.json").read_bytes(),
        pins,
        (folder / "release.json").read_bytes(),
    )
    positions, chapters, native = {}, {}, {}
    catalogues = {}
    for e in bundle.editions:
        key = e.source.id.removeprefix("edition:")
        books = inventory(e)
        catalogues[key] = {
            p.key: compare(p.model_dump(), books, guide.divisions[key])
            for p in guide.profiles
        }
        for b in e.books:
            for c in b.chapters:
                chapters[key, b.code, c.label] = [
                    v.label if v.kind == "text" else None for v in c.verses
                ]
                for i, v in enumerate(c.verses):
                    if v.kind == "text":
                        positions[e.source.id, e.source.snapshot, v.id] = (
                            b.code,
                            c.label,
                            i,
                        )
                        native[v.id] = [key, b.code, c.label, [v.label]]
    for t in guide.trails:
        for card in t.cards:
            for _, ref in card.refs:
                version, source, snap, kind, *ids = ref.split("/")
                if version != "v1" or len(ids) != {"v": 1, "r": 2}.get(kind):
                    raise ValueError("Invalid Scripture link")
                a, b = [positions[source, snap, s] for s in [ids[0], ids[-1]]]
                if (
                    a[:2] != b[:2]
                    or a[2] > b[2]
                    or None in chapters[source[8:], *a[:2]][a[2] : b[2] + 1]
                ):
                    raise ValueError("Invalid Scripture range")
    rows = [
        {"name": spec.name, "cells": list(cells), "unnumbered": spec.unnumbered}
        for spec in guide.series
        for cells in intervals(spec, chapters)
    ]
    for passage, group in paths["parallels"].items():
        rows.append(
            {"name": "Same invocation", "cells": [native[sid] for _, sid, *_ in group]}
        )
    seen = set()
    for row in rows:
        for key, book, ch, labels in row["cells"]:
            for label in labels:
                if (key, book, ch, label) in seen:
                    raise ValueError("Conflicting comparison rows")
                seen.add((key, book, ch, label))
    layers = compile_layers(bundle, folder, guide.model_dump())
    encoded = json.dumps(
        layers, sort_keys=True, ensure_ascii=False, separators=(",", ":")
    ).encode()
    if hashlib.sha256(encoded).hexdigest() != pins["layers"]:
        raise ValueError("Changed constellation searches or guide metadata")
    return dict(
        layers=layers,
        version=1,
        revision=pins["guide"],
        starts=guide.starts,
        rows=rows,
        catalogues=catalogues,
        profiles=[dict(key=p.key, title=p.title, url=p.url) for p in guide.profiles],
        credits=guide.credits,
        trails=[t.model_dump() for t in guide.trails],
        step={k: guide.step[k] for k in ["source", "terms", "credit", "sha256"]},
    )
