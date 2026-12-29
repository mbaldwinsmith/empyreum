"""Publish only the approved occurrence notes with their original language release."""

import json
from hashlib import sha256
from pathlib import Path

PACKET = Path(__file__).resolve().parents[2] / "sources/alpha/word-notes.json"
APPROVED = "df6bb3ec4cfb0fffc035e51c740c6036d9283cb874c054c6b71fa8d1bd07360a"


def validate(site, packet, page):
    if packet["version"] != 1:
        raise ValueError("Unknown version")
    root = site / "words"
    index = (root / "index.json").read_bytes()
    if f'name="word-release" content="{sha256(index).hexdigest()}"' not in page:
        raise ValueError("Wrong word release")
    editions = {e["source"]["id"]: e for e in json.loads(index)["editions"]}
    seen = set()
    for note in packet["notes"]:
        e = editions[note["edition"]]
        if e["source"] != packet["sources"][note["edition"]]:
            raise ValueError("Changed source terms")
        b = next(i for i, book in enumerate(e["books"]) if book["name"] == note["book"])
        book = e["books"][b]
        raw = (root / note["edition"] / f"b{b}.json").read_bytes()
        if sha256(raw).hexdigest() != book["sha"] or e["stamp"] != note["stamp"]:
            raise ValueError("Changed witness")
        line = json.loads(raw)[book["labels"].index(note["verse"])]
        words = [w for w in line if isinstance(w, list)]
        n = note["word"]
        if (
            not 1 <= n <= len(words)
            or words[n - 1][:2] != [note["id"], note["raw"]]
            or note["id"] in seen
        ):
            raise ValueError("Invalid occurrence")
        seen.add(note["id"])
        if not note["ref"] or any(
            not packet["references"][r].startswith("https://") for r in note["ref"]
        ):
            raise ValueError("Missing citation")


def approved(site, page):
    raw = PACKET.read_bytes()
    if sha256(raw).hexdigest() != APPROVED:
        raise ValueError("Unapproved word notes")
    packet = json.loads(raw)
    validate(site, packet, page)
    return {key: packet[key] for key in ("notes", "references")}


def attach(site, page, packet=None):
    if page.count("</head>") != 1 or 'id="wordNotes"' in page:
        raise ValueError("Expected a fresh reader")
    if packet is None:
        packet = approved(site, page)
    else:
        validate(site, packet, page)
    payload = json.dumps(packet, ensure_ascii=False, separators=(",", ":")).replace(
        "<", r"\u003c"
    )
    return page.replace(
        "</head>",
        f'<script type="application/json" id="wordNotes">{payload}</script></head>',
    )
