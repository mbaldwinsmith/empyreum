"""Publish the approved listening journey or stage a separate review copy."""

import argparse
import base64
import json
import re
import shutil
from hashlib import sha256
from html import escape
from pathlib import Path
from string import Template

from . import shelf, word_notes


def digest(data):
    return sha256(data).hexdigest()


def grammar(analysis):
    lemma, code, _ = analysis
    label = {"N- ----NSM-": "Noun · nominative singular masculine"}.get(code)
    return " · ".join(filter(None, [lemma, label, code]))


def render(site, entry, sound):
    if entry["version"] != 1 or digest(sound) != entry["audio_sha256"]:
        raise ValueError("Unexpected recording")
    if not re.fullmatch("[a-z][a-z0-9-]*", entry["key"]):
        raise ValueError("Invalid journey key")
    verses = entry["verses"]
    ids = [v["id"] for v in verses]
    if (
        not ids
        or len(set(ids)) != len(ids)
        or not all(
            re.fullmatch(r"[a-zA-Z0-9.-]+", v["id"]) and v["text"].strip()
            for v in verses
        )
    ):
        raise ValueError("Missing or repeated transcript entry")
    page = (site / "index.html").read_text()
    packet = word_notes.approved(site, page)
    (note,) = [n for n in packet["notes"] if n["id"] == entry["word_id"]]
    edition = json.loads(word_notes.PACKET.read_bytes())["sources"][note["edition"]]
    index = json.loads((site / "words/index.json").read_bytes())
    (pack,) = [e for e in index["editions"] if e["stamp"] == note["stamp"]]
    book = next(i for i, b in enumerate(pack["books"]) if b["name"] == note["book"])
    lines = json.loads(
        (site / "words" / note["edition"] / f"b{book}.json").read_bytes()
    )
    row = lines[pack["books"][book]["labels"].index(note["verse"])]
    (token,) = [w for w in row if isinstance(w, list) and w[0] == note["id"]]
    (citation,) = note["ref"]
    reference = packet["references"][citation]
    for key in ("source", "permission", "text"):
        if not entry[key].startswith("https://"):
            raise ValueError("Expected HTTPS evidence")
    fields = {
        k: escape(entry[k])
        for k in (
            "title",
            "passage",
            "edition",
            "reader",
            "source",
            "permission",
            "text",
            "rights",
        )
    }
    identity = digest(
        json.dumps([entry["key"], entry["edition"], verses], sort_keys=True).encode()
    )
    rendered = (
        Template((shelf.ASSETS / "listening.html").read_text())
        .substitute(
            **fields,
            identity=identity,
            audio=base64.b64encode(sound).decode(),
            word=escape(note["raw"]),
            address=escape(f"{note['book']} {note['verse']} · word {note['word']}"),
            note=escape(note["note"]),
            sense=escape(note["title"]),
            grammar=escape("MorphGNT · " + " / ".join(grammar(a) for a in token[4])),
            credit="An editorial note on the Greek verse. The recording follows a separate English text.",
            citation=escape(citation),
            reference=escape(reference),
            greek=escape(
                edition["credit"]
                + " "
                + edition["text"]
                + " "
                + edition["annotations"]
                + " Empyreum extracted one form and expanded its code."
            ),
            terms=" ".join(
                f'<a href="{escape(url)}">Source {i} (online)</a>'
                for i, url in enumerate(edition["terms"], 1)
            ),
            verses="\n".join(
                f'<p><button type="button" aria-label="Bookmark verse {escape(v["number"])}" aria-pressed="false" id="{v["id"]}">{escape(v["number"])}</button><span>{escape(v["text"])}</span></p>'
                for v in verses
            ),
        )
        .encode()
    )
    return rendered, dict(
        key=entry["key"],
        title=entry["title"],
        listening=True,
        trail=True,
        size=len(rendered),
        sha=digest(rendered),
        snapshot=identity,
        credit=entry["rights"],
        description=" · ".join(
            [
                entry["passage"],
                entry["edition"],
                "Audio, transcript and Greek word study",
            ]
        ),
    )


PACKET = word_notes.PACKET.with_name("listening.json")
APPROVED = "0b7e233c082d4d3775eb67a6f01c1b4a87b8babbce86a70fc3b2c175acc20ba2"


def approved(site):
    raw = PACKET.read_bytes()
    if digest(raw) != APPROVED:
        raise ValueError("Unapproved listening transcript or evidence")
    return render(site, json.loads(raw), PACKET.with_suffix(".mp3").read_bytes())


def publish(site):
    install(site / "offline", *approved(site))


def stage(site, output, entry, sound):
    if output.resolve().is_relative_to(site.resolve()) or output.exists():
        raise ValueError("Use a fresh, separate review directory")
    data, item = render(site, entry, sound)
    shutil.copytree(site, output, ignore=shutil.ignore_patterns("release"))
    install(output / "offline", data, item)


def install(folder, data, item):
    shell = (folder / "index.html").read_text()
    items = json.loads(shell.rsplit("start(", 1)[1].split(")\n</script>", 1)[0])
    if any(p["key"] == item["key"] for p in items):
        raise ValueError("Duplicate pack")
    (folder / (item["key"] + ".html")).write_bytes(data)
    shelf.write_library(folder, [item, *items])
    print(item["key"], item["sha"], len(data), "bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("site", "output", "entry", "recording"):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    stage(
        args.site,
        args.output,
        json.loads(args.entry.read_bytes()),
        args.recording.read_bytes(),
    )
