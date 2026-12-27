"""Private discovery only. stdout is never a publication input."""
import argparse
import gzip
import hashlib
import json
import sqlite3
from pathlib import Path


def sha(data):
    return hashlib.sha256(data).hexdigest()


def revision(item):
    return sha(json.dumps(item, sort_keys=True, ensure_ascii=False).encode())


def passages(archive, phrase):
    if not phrase.strip():
        raise ValueError("Missing phrase")
    for u in archive["units"]:
        for number, text in enumerate(u["paragraphs"], 1):
            if phrase.casefold() in text.casefold():
                yield dict(source=u["url"], digest=u["digest"], paragraph=number,
                           author=archive["periods"][u["period"]]["name"],
                           work=u["title"], context=text, match=phrase)


def occurrences(db, witness, book, address, spelling):
    rows = db.execute(
        "SELECT id,ordinal,data FROM occurrences WHERE witness=? AND book=? "
        "AND address=? ORDER BY ordinal", (witness, book, address))
    for sid, ordinal, data in rows:
        token = json.loads(data)
        if token[0] != sid:
            raise ValueError("Stale occurrence")
        if spelling in token[1:3]:
            yield dict(witness=witness, book=book, address=address,
                       ordinal=ordinal, token=token)


def screen(records):
    seen = set()
    for record in records:
        rev = revision(record)
        if rev in seen:
            continue
        seen.add(rev)
        yield dict(revision=rev, evidence=record, state="candidate",
                   independent_check=None, human_decision=None,
                   cautions=["Check speaker, edition, context, and alternative readings.",
                             "No alignment or dependence follows from a match."])


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    modes = cli.add_mutually_exclusive_group(required=True)
    modes.add_argument("--phrase")
    modes.add_argument("--word", nargs=4, metavar=("WITNESS", "BOOK", "ADDRESS", "FORM"))
    cli.add_argument("--db", type=Path)
    args = cli.parse_args()
    root = Path(__file__).resolve().parents[1]
    if args.word:
        if not args.db:
            cli.error("--word requires --db")
        with sqlite3.connect(args.db.resolve().as_uri()+"?mode=ro", uri=True) as db:
            records = list(occurrences(db, *args.word))
    else:
        raw = gzip.decompress((root / "sources/alpha/history.json.gz").read_bytes())
        if sha(raw) != json.loads((root / "web/src/history-pin.json").read_bytes())["sha256"]:
            raise ValueError("Unexpected history revision")
        records = passages(json.loads(raw), args.phrase)
    for candidate in screen(records):
        print(json.dumps(candidate, ensure_ascii=False))
