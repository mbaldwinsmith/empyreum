"""Validate the review packet. Optionally create a separate, local review site."""

import argparse
import json
import shutil
from hashlib import sha256
from pathlib import Path


def validate(site, packet):
    if packet["version"] != 1:
        raise ValueError("Unknown version")
    root = site / "words"
    index = (root / "index.json").read_bytes()
    if (
        f'name="word-release" content="{sha256(index).hexdigest()}"'
        not in (site / "index.html").read_text()
    ):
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


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("packet", type=Path)
    parser.add_argument("site", type=Path)
    parser.add_argument("--preview", type=Path)
    args = parser.parse_args()
    packet = json.loads(args.packet.read_bytes())
    validate(args.site, packet)
    print(
        len(packet["notes"]),
        "verified occurrences",
        sha256(args.packet.read_bytes()).hexdigest(),
    )
    if args.preview:
        if args.preview.resolve().is_relative_to(args.site.resolve()):
            raise ValueError("Use a separate directory")
        shutil.copytree(args.site, args.preview)
        html = args.preview / "index.html"
        payload = json.dumps(packet).replace("<", r"\u003c")
        html.write_text(
            html.read_text().replace(
                "</head>",
                f'<script type="application/json" id="wordNotes">{payload}</script></head>',
            )
        )
