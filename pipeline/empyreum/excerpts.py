"""Catena 1. A reviewed excerpt is bound to one evidence revision, never to a verse alone."""

import json
import re
from hashlib import sha256
from urllib.parse import urlsplit


def digest(data):
    return sha256(data).hexdigest()


def fingerprint(value):
    return digest(
        json.dumps(
            value, sort_keys=True, separators=(",", ":"), ensure_ascii=False
        ).encode()
    )


def check(ok, message):
    if not ok:
        raise ValueError(message)


def targets(cards, parallels):
    result = {}
    for card in cards:
        if not card.get("rendering") and card["passages"]:
            result[card["id"]] = (
                card["revision"],
                card.get("writing"),
                card.get("paragraph"),
            )
    for row in parallels:
        key = f"{row[0]}/{row[1]}/{row[2]}"
        check(key not in result, "Ambiguous parallel")
        result[key] = (fingerprint(row), row[0], row[1])
    return result


def project(rows, allowed, writings):
    projected = {}
    for row in rows:
        key = row["key"]
        check(key in allowed and key not in projected, "Unknown or repeated target")
        revision, writing, paragraph = allowed[key]
        check(row["revision"] == revision, "Changed claim")
        fields = (
            "text",
            "credit",
            "speaker",
            "source",
            "rendering",
            "locator",
            "basis",
        )
        check(
            all(isinstance(row[k], str) and row[k].strip() for k in fields),
            "Missing credit",
        )
        link = urlsplit(row["source"])
        check(
            link.scheme == "https" and link.hostname and not link.username,
            "Invalid source",
        )
        machine = row["rendering"] in (
            "Machine translation from Greek",
            "Machine translation from Latin",
        )
        check(machine or row["rendering"] == "Historical English", "Unknown rendering")
        check(
            not machine or (row.get("original") and row.get("translationVersion")),
            "Missing original",
        )
        proof = row["proof"]
        if writing:
            check(proof.get("work") == writing, "Wrong work")
        if paragraph:
            check(proof.get("paragraph") == paragraph, "Wrong paragraph")
        if "work" in proof:
            work, p = proof["work"], proof["paragraph"]
            check(
                not machine
                and work in writings
                and type(p) is int
                and 1 <= p <= len(writings[work]),
                "Missing source paragraph",
            )
            line = writings[work][p - 1]
            start, end = proof["start"], proof["end"]
            check(
                type(start) is int
                and type(end) is int
                and 0 <= start < end <= len(line)
                and digest(line.encode()) == proof["sha256"]
                and line[start:end] == row["text"],
                "Changed excerpt or context",
            )
        else:
            # External transcriptions and translations need separate source verification.
            check(
                re.fullmatch("[0-9a-f]{64}", proof["sha256"]), "Missing evidence digest"
            )
            if "start" in proof:
                check(
                    not machine
                    and re.fullmatch("[0-9a-f]{64}", proof.get("input", ""))
                    and type(proof["paragraph"]) is int
                    and proof["paragraph"] > 0
                    and type(proof["start"]) is int
                    and type(proof["end"]) is int
                    and proof["start"] >= 0
                    and proof["end"] - proof["start"] == len(row["text"]),
                    "Invalid external span",
                )
            else:
                evidence = row["original"] if machine else row["text"]
                check(digest(evidence.encode()) == proof["sha256"], "Changed evidence")
        item = {k: row[k] for k in fields}
        if machine:
            item.update(
                original=row["original"], translationVersion=row["translationVersion"]
            )
        if row.get("note"):
            item["note"] = row["note"]
        projected[key] = item
    return projected


def embedded(data):
    if not data:
        return ""
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace(
        "<", r"\u003c"
    )
    return f'<script type="application/json" id="catena-excerpts">{raw}</script>'


def approved(batch, register):
    check(batch["version"] == register["version"] == 1, "Unsupported excerpt format")
    seen = set()
    for row in batch["rows"]:
        key = fingerprint(row)
        check(
            key not in seen and row["key"] not in register["withdrawn"],
            "Repeated or withdrawn excerpt",
        )
        decision = register["cleared"].get(key, {})
        check(
            row["state"] == "released"
            and decision.get("editorial")
            and decision.get("rights")
            and decision.get("publication"),
            "Missing release decision",
        )
        seen.add(key)
    check(seen == set(register["cleared"]), "Stale excerpt register")
    return batch["rows"]


def release(pins, dist, script):
    from .patristic_parallels import writings

    batch = json.loads((pins / "excerpts.json").read_bytes())
    register = json.loads((pins / "excerpt-release.json").read_bytes())
    rows = approved(batch, register)
    if not rows:
        return ""

    def payload(name, default):
        marker = f'id="{name}">'
        return (
            json.loads(script.split(marker)[1].split("</script>")[0])
            if marker in script
            else default
        )

    allowed = targets(
        payload("cosmos-connections", {})["items"], payload("semantic-links", [])
    )
    sources = {unit[2]: lines for unit, lines in writings(dist)}
    return embedded(project(rows, allowed, sources))
