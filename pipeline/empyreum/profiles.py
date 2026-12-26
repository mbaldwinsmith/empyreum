"""Edition-specific tables of contents and inventory audit."""

import argparse
import json
from pathlib import Path

from .bundle import ROOT

SOURCES = ROOT / "sources"


def load():
    config = json.loads((SOURCES / "profiles.json").read_bytes())
    if config["version"] != 1:
        raise ValueError("Unknown profile format")
    for p in config["profiles"]:
        codes = dict(p["books"])
        if (
            len(codes) != len(p["books"])
            or not (set(p["aliases"]) | set(p["appendix"]) | set(p["disputed"]))
            <= codes.keys()
        ):
            raise ValueError("Duplicate or unknown profile member")
    return config["profiles"]


def inventory(edition):
    result = {}
    for b in edition.books:
        gaps = [
            f"{c.label}:{v.label}"
            for c in b.chapters
            for v in c.verses
            if v.kind != "text"
        ]
        count = sum(len(c.verses) for c in b.chapters)
        result[b.code] = dict(
            name=b.name,
            aliases=b.aliases,
            chapters=len(b.chapters),
            indexed=count - len(gaps),
            notes=gaps,
        )
    return result


def compare(profile, books, divisions):
    # An association is a book-level lead. It never maps individual verses.
    used = set()
    rows = []
    members = dict(profile["books"])
    for code, title in profile["books"]:
        keys, note = divisions.get(code, ([code], ""))
        keys = list(keys)
        if code == "BAR" and "LJE" in members and "LJE" in keys:
            keys.remove("LJE")
        if code == "PSA" and profile["key"] == "catholic" and "PS2" in keys:
            keys.remove("PS2")
        if code in divisions and set(keys) - books.keys():
            raise ValueError("Stale division rule for " + code)
        available = [key for key in keys if key in books]
        if not available:
            note = "Source gap. No matching book."
        used.update(available)
        rows.append(
            dict(
                code=code,
                title=title,
                aliases=profile["aliases"].get(code, []),
                included=True,
                appendix=code in profile["appendix"],
                disputed=code in profile["disputed"],
                sources=available,
                note=note,
            )
        )
    for key in sorted(books.keys() - used):
        note = {
            "2ES": "Different work. Do not conflate with OLEB 2 Esdras (Ezra).",
            "EST": "Shorter variant, retained separately from Greek Esther.",
            "DAN": "Shorter variant, retained separately from Greek Daniel.",
            "PS2": "Psalm 151 is outside this sequence.",
        }.get(key, "Outside this table of contents. Local reception requires review.")
        rows.append(
            dict(
                code=key,
                title=books[key]["name"],
                aliases=books[key]["aliases"],
                included=False,
                appendix=False,
                disputed=False,
                sources=[key],
                note=note,
            )
        )
    return rows


def audit(store):
    # authorised rebuilds from both inventories, checks book counts and
    # reconciles each non-empty search body and source ID in both directions.
    from .alpha import authorised

    readings, _ = authorised(store)
    rules = json.loads((SOURCES / "divisions.json").read_bytes())
    profiles = load()
    for edition in readings.editions:
        books = inventory(edition)
        source = edition.source.id.removeprefix("edition:")
        yield dict(
            title=edition.title,
            source=edition.source.model_dump(),
            books=books,
            profiles={p["key"]: compare(p, books, rules[source]) for p in profiles},
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", required=True, type=Path)
    print(
        json.dumps(list(audit(parser.parse_args().store)), ensure_ascii=False, indent=2)
    )
