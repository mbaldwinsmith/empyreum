"""Build an isolated word catalogue from the registered source archives."""

import argparse
import hashlib
import json
import shutil
import sqlite3
import tempfile
import urllib.request
from collections import Counter, defaultdict
from contextlib import ExitStack, closing
from pathlib import Path
from zipfile import ZipFile

from . import listening
from .witnesses import Word, greek, hebrew, key, latin, swete
from .word_notes import attach

ROOT = Path(__file__).resolve().parents[2]
PINS = ROOT / "sources/alpha/words.json"
ADAPTERS = {
    "oshb": hebrew,
    "lxx-swete": swete,
    "morphgnt-sblgnt": greek,
    "vulgclementine": latin,
}
SCHEMA = """
CREATE TABLE books(witness TEXT, book TEXT, position INTEGER, contents BLOB,
 PRIMARY KEY(witness,book));
CREATE TABLE occurrences(id TEXT PRIMARY KEY, witness TEXT, book TEXT, address TEXT, ordinal INTEGER, data BLOB,
 FOREIGN KEY(witness,book) REFERENCES books(witness,book));
CREATE TABLE terms(witness TEXT, bucket INTEGER, lookup TEXT, location INTEGER);
CREATE TABLE relations(revision TEXT PRIMARY KEY, verb TEXT, basis TEXT);
CREATE TABLE members(revision TEXT REFERENCES relations, side INTEGER, position INTEGER, word TEXT REFERENCES occurrences, PRIMARY KEY(revision,side,position));
CREATE INDEX reverse_members ON members(word);
"""


def encode(obj):
    return json.dumps(
        obj, ensure_ascii=False, separators=(",", ":"), sort_keys=True
    ).encode()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def archive_hash(z):
    # GitHub may change ZIP headers without changing the underlying files.
    h = hashlib.sha256()
    for name in sorted(z.namelist()):
        if not name.endswith("/"):
            h.update(hashlib.sha256(name.encode() + b"\0" + z.read(name)).digest())
    return h.hexdigest()


def opened(stack, folder, pin, fetch):
    path = folder / (pin["name"] + ".zip")
    if not path.exists() and fetch:
        with urllib.request.urlopen(pin["url"], timeout=100) as response:
            data = response.read(40_000_001)
            if len(data) > 40_000_000:
                raise ValueError("Oversize language input")
            path.write_bytes(data)
    z = stack.enter_context(ZipFile(path))
    if archive_hash(z) != pin["digest"]:
        raise ValueError(f"Unrecognised archive {path.name}")
    return z


def bucket(term):
    h = 0
    for c in term:
        h = (h * 31 + ord(c)) % 64
    return h


def terms(word, modes):
    for mode in modes:
        if mode == "lemma":
            lemmas = {s for a in word.analyses for s in [a[0], *a[0].split("/")] if s}
            for lemma in sorted(lemmas):
                yield "lemma:" + key(lemma, mode)
        else:
            yield mode + ":" + key(word.form, mode)


def store_book(db, witness, stamp, modes, name, number, rows):
    # The packed location is a disposable search pointer. Only the opaque,
    # revision-bound occurrence ID is used in external links.
    addresses = []
    contents = []
    occurrences = []
    postings = []
    seen = Counter()
    for i, (chapter, label, parts) in enumerate(rows):
        address = chapter + ":" + label
        seen[address] += 1
        if seen[address] > 1:
            address += f" [{seen[address]}]"
        addresses.append(address)
        line = []
        pos = 0
        for w in parts:
            if not isinstance(w, Word):
                line.append(w)
                continue
            if i >= 10000 or pos >= 1000 or not w.form:
                raise ValueError("Unexpected occurrence bounds")
            sid = digest(
                encode([stamp, name, address, w.source or pos, w.raw, w.variant])
            )[:24]
            token = [sid, w.raw, w.form, w.source, w.analyses, w.variant]
            line.append(token)
            occurrences.append((sid, witness, name, address, pos, encode(token)))
            loc = (number * 10000 + i) * 1000 + pos
            for term in terms(w, modes):
                postings.append((witness, bucket(term), term, loc))
            pos += 1
        contents.append(line)
    if not occurrences:
        raise ValueError("Empty book")
    db.execute(
        "INSERT INTO books VALUES(?,?,?,?)", (witness, name, number, encode(contents))
    )
    db.executemany("INSERT INTO occurrences VALUES(?,?,?,?,?,?)", occurrences)
    db.executemany("INSERT INTO terms VALUES(?,?,?,?)", postings)
    return addresses, len(occurrences)


def prepare(folder, db, register, pins, fetch=False):
    db.execute("PRAGMA foreign_keys=ON")
    db.executescript(SCHEMA)
    entries = []
    for source in register:
        witness = source["id"]
        release = pins[witness]
        stamp = digest(encode([release["archives"], release["tokenisation"]]))
        modes = release["modes"]
        books = []
        count = 0
        with ExitStack() as stack:
            archives = [opened(stack, folder, p, fetch) for p in release["archives"]]
            for i, (name, rows) in enumerate(ADAPTERS[witness](*archives)):
                labels, total = store_book(db, witness, stamp, modes, name, i, rows)
                count += total
                books.append({"name": name, "labels": labels})
        observed = [len(books), sum(len(b["labels"]) for b in books), count]
        if observed != release["coverage"]:
            raise ValueError(f"{witness} inventory changed {observed}")
        print(witness, observed, flush=True)
        entries.append(
            dict(
                source=source,
                stamp=stamp,
                modes=modes,
                books=books,
                title=release["title"],
                example=release["example"],
            )
        )
    db.execute("CREATE INDEX by_term ON terms(witness,bucket,lookup,location)")
    db.execute("CREATE INDEX by_address ON occurrences(witness,book,address,ordinal)")
    return entries


def connect_words(db, claim):
    if claim["state"] != "approved":
        return None
    if not claim["basis"].strip() or not claim["verb"].strip():
        raise ValueError("Missing alignment evidence")
    ends = []
    for side in ("origin", "target"):
        found = []
        for sid in claim[side]:
            row = db.execute(
                "SELECT witness,book,address,ordinal FROM occurrences WHERE id=?",
                (sid,),
            ).fetchone()
            if not row:
                raise ValueError("Stale word alignment")
            if found and (
                found[-1]["where"][:3] != row[:3] or found[-1]["where"][3] >= row[3]
            ):
                raise ValueError("Use a single ordered span per endpoint")
            found.append(dict(id=sid, where=row))
        if not found:
            raise ValueError("Empty word span")
        ends.append(found)
    revision = digest(encode(claim))
    db.execute(
        "INSERT INTO relations VALUES(?,?,?)", (revision, claim["verb"], claim["basis"])
    )
    db.executemany(
        "INSERT INTO members VALUES(?,?,?,?)",
        (
            (revision, side, i, v["id"])
            for side, words in enumerate(ends)
            for i, v in enumerate(words)
        ),
    )
    return dict(revision=revision, verb=claim["verb"], basis=claim["basis"], ends=ends)


def export(db, entries, claims, dest):
    dest.mkdir()

    def write(path, data):
        path.write_bytes(data)
        return digest(data)

    for entry in entries:
        witness = entry["source"]["id"]
        folder = dest / witness
        folder.mkdir()
        for i, contents in db.execute(
            "SELECT position,contents FROM books WHERE witness=? ORDER BY position",
            (witness,),
        ):
            entry["books"][i]["sha"] = write(folder / f"b{i}.json", contents)
        shards = []
        for i in range(64):
            mapping = defaultdict(list)
            for term, loc in db.execute(
                "SELECT lookup,location FROM terms WHERE witness=? AND bucket=? ORDER BY lookup,location",
                (witness, i),
            ):
                mapping[term].append(loc)
            shards.append(write(folder / f"s{i}.json", encode(mapping)))
        entry["shards"] = shards
    links = [link for claim in claims if (link := connect_words(db, claim))]
    manifest = dict(version=1, editions=entries, links=links)
    return write(dest / "index.json", encode(manifest))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", type=Path, required=True)
    parser.add_argument("--fetch", action="store_true")
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    store = args.store.resolve()
    if store.is_relative_to(ROOT / "web"):
        parser.error("Keep source archives outside the website")
    store.mkdir(parents=True, exist_ok=True)
    register = json.loads((ROOT / "sources/languages.json").read_bytes())["sources"]
    pins = json.loads(PINS.read_bytes())
    with tempfile.TemporaryDirectory(dir=store) as temp:
        folder = Path(temp)
        path = folder / "words.sqlite"
        with closing(sqlite3.connect(path)) as db, db:
            entries = prepare(store, db, register, pins["editions"], args.fetch)
            sha = export(db, entries, pins["links"], folder / "words")
        print("word release", sha)
        if args.publish:
            if sha != pins["manifest"]:
                raise ValueError("Unapproved language package")
            dist = ROOT / "web/dist"
            html = dist / "index.html"
            page = html.read_text(encoding="utf8")
            if page.count("<!-- word-release -->") != 1 or (dist / "words").exists():
                raise ValueError("Build a fresh shell")
            shutil.copytree(folder / "words", dist / "words")
            html.write_text(
                attach(
                    dist,
                    page.replace(
                        "<!-- word-release -->",
                        f'<meta name="word-release" content="{sha}">',
                    ),
                ),
                encoding="utf8",
            )
            listening.publish(dist)
        else:
            # Keep one local rehearsal, never write to a serving directory.
            output = store / ("preview-" + sha)
            if not output.exists():
                (folder / "words").rename(output)
        path.replace(store / "words.sqlite")


if __name__ == "__main__":
    main()
