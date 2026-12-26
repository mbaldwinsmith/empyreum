"""Reconcile selected conditional STEP rules with checked reading groups locally."""

import argparse
import json
import re
from collections import defaultdict
from pathlib import Path

from .alpha import PINS, ROOT, authorised, project_links
from .concordance import cautions
from .discovery import acquire
from .guide import compile_guide


def rules(text, expected):
    cautions(text, expected)
    lines = text.splitlines()
    start = next(
        i for i, line in enumerate(lines) if line.startswith("#DataStart(Expanded)")
    )
    result = defaultdict(list)
    for n, line in enumerate(lines[start + 2 :], start + 3):
        if line.startswith("#DataEnd(Expanded)"):
            break
        fields = line.split("\t")
        if len(fields) >= 9:
            result[fields[1]].append(
                dict(
                    line=n,
                    tradition=fields[0],
                    standard=fields[2],
                    action=fields[3],
                    tests=fields[8],
                    original=line,
                )
            )
    return result


def passes(tests, chapters, headings):
    # The trial only interprets this limited subset. Unknown means hold for review.
    for item in tests.split("&"):
        m = re.fullmatch(
            r"([A-Za-z0-9]+\.\d+):(\d+|TextBeforeV1)=(Exist|Last|NotExist)",
            item.strip(),
        )
        if not m:
            return None
        chapter, label, condition = m.groups()
        labels = chapters.get(chapter.upper())
        if not labels:
            return None
        if label == "TextBeforeV1" and condition == "NotExist":
            if chapter.upper() not in headings:
                return None
        elif condition == "Exist":
            if label not in labels:
                return False
        elif condition == "Last":
            if label != labels[-1]:
                return False
        else:
            return None
    return True


def assess(cells, index, editions, config):
    candidates = []
    standards = []
    for key, book, ch, labels in cells:
        edition = editions[key]
        chapter = config["books"][book] + "." + ch
        destinations = []
        for v in labels:
            ref = chapter + ":" + v
            if key == config["standard"] and book in config["standardBooks"]:
                destinations.append(ref)
                continue
            selected = []
            for rule in index[ref]:
                if config["types"][key] not in rule["tradition"].split("+"):
                    continue
                valid = passes(rule["tests"], edition["chapters"], edition["headings"])
                candidates.append(
                    dict(
                        **rule,
                        source=key,
                        snapshot=edition["snapshot"],
                        segment=edition["ids"][book, ch, v],
                        condition=valid,
                    )
                )
                if valid is True:
                    selected.append(rule["standard"])
            if len(selected) != 1:
                return "review", candidates
            destinations.extend(selected)
        standards.append(destinations)
    if not all(s == standards[0] for s in standards):
        return "review", candidates
    if any(s.endswith(":Title") for s in standards[0]):
        return "heading", candidates
    return ("group" if len(standards[0]) > 1 else "agrees"), candidates


def trial(store, fetch):
    config = json.loads((ROOT / "sources/numbering-trial.json").read_bytes())
    pin = json.loads((ROOT / "sources/numbering.json").read_bytes())["tvTms"]
    text = acquire(store, "TVTMS.txt", pin, fetch).decode("utf-8-sig")
    index = rules(text, pin["expected"])
    readings, _ = authorised(store)
    guide = compile_guide(
        PINS, readings, project_links(store, readings, ROOT / "sources/proposals.json")
    )
    editions = {}
    for e in readings.editions:
        key = e.source.id[8:]
        chapters = {}
        ids = {}
        for b in e.books:
            if b.code not in config["books"]:
                continue
            for c in b.chapters:
                for v in c.verses:
                    ids[b.code, c.label, v.label] = v.id
                chapters[b.code, c.label] = [v.label for v in c.verses]
        editions[key] = dict(
            ids=ids,
            snapshot=e.source.snapshot,
            labels=chapters,
            headings={h.upper() for h in config["titleChecks"].get(key, [])},
        )
    results = []
    for row in guide["rows"]:
        if not all(b in config["books"] for _, b, _, _ in row["cells"]):
            continue
        for key, book, _, _ in row["cells"]:
            e = editions[key]
            e["chapters"] = {
                config["books"][b].upper() + "." + ch: values
                for (b, ch), values in e["labels"].items()
                if b == book
            }
        state, matches = assess(row["cells"], index, editions, config)
        results.append(dict(**row, state=state, rules=matches))
    return dict(
        step=pin,
        trial=config,
        changes="Selected expanded rules checked against issued local labels. Conflicts withheld.",
        results=results,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", type=Path, required=True)
    parser.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    print(json.dumps(trial(args.store, args.fetch), ensure_ascii=False, indent=2))
