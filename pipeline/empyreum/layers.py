"""Build concordances of literal phrases in the authorised running text only."""

import json
import re
from collections import defaultdict


def compile_layers(bundle, folder, guide):
    config = json.loads((folder / "layers.json").read_bytes())
    if (
        config.keys() != {"version", "searches", "cards", "centre"}
        or config["version"] != 1
    ):
        raise ValueError("Unexpected layer configuration")
    if {c["id"] for t in guide["trails"] for c in t["cards"]} != config["cards"].keys():
        raise ValueError("Missing or unpublished guide card")
    for kind, who, work, tradition, role in config["cards"].values():
        if kind not in ("scripture", "fathers", "worship", "theme") or not all(
            (who, work, tradition, role)
        ):
            raise ValueError("Missing trail metadata")
    if config["centre"] not in {
        key for key, kind, *_ in config["searches"] if kind == "revelation"
    }:
        raise ValueError("The centre must resolve to a published divine name")
    config["hits"] = concordance(bundle, config["searches"])
    return config


def concordance(bundle, searches):
    # One literal search per term. Capitalisation is significant for names.
    terms = defaultdict(list)
    hits = {}
    for key, kind, label, clauses in searches:
        if (
            not key
            or key in hits
            or kind not in ("persons", "revelation", "theme", "worship")
            or not label
            or not clauses
        ):
            raise ValueError("Invalid search")
        hits[key] = []
        for i, terms_in_clause in enumerate(clauses):
            if not terms_in_clause or not all(t.strip() for t in terms_in_clause):
                raise ValueError("Empty match")
            for t in terms_in_clause:
                terms[t].append((key, i, len(terms_in_clause)))
    lookup = defaultdict(list)
    for term, entries in terms.items():
        word = re.match(r"\w+", term)[0]
        lookup[word].append(
            (re.compile(r"(?<!\w)" + re.escape(term) + r"(?!\w)"), entries)
        )
    for index, edition in enumerate(bundle.editions):
        for book in edition.books:
            for chapter in book.chapters:
                for verse in chapter.verses:
                    if verse.kind != "text":
                        continue
                    counters = defaultdict(int)
                    found = {}
                    for word in set(re.findall(r"\w+", verse.text)):
                        for pattern, entries in lookup.get(word, ()):
                            if pattern.search(verse.text):
                                for key, i, size in entries:
                                    counters[key, i] += 1
                                    if counters[key, i] == size:
                                        found[key] = min(i, found.get(key, i))
                    for key, i in found.items():
                        hits[key].append(
                            [
                                index,
                                verse.id,
                                f"{book.name} {chapter.label}:{verse.label}",
                                i,
                            ]
                        )
    if any(len(vs) < 2 for vs in hits.values()):
        raise ValueError("Search needs multiple readings")
    return hits
