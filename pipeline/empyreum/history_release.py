"""Split only the owner-approved H16 projection. Never read a private review store."""

import gzip
import json
from pathlib import Path

from .reception import digest, encode

ROOT = Path(__file__).resolve().parents[2]


def approved(pins, catalogue):
    record = json.loads((pins / "history-release.json").read_bytes())
    accepted = record["accepted"]
    pin = json.loads((ROOT / "web/src/history-pin.json").read_bytes())
    if (
        record["version"] != 1
        or record["scope"] != "history-patristic-reading-and-search"
        or not accepted
        or accepted in record["withdrawn"]
        or pin["sha256"] != accepted
    ):
        raise ValueError("No active History release")
    raw = gzip.decompress((pins / "history.json.gz").read_bytes())
    if digest(raw) != accepted:
        raise ValueError("Unapproved History revision")
    data = json.loads(raw)
    [item] = [e for e in catalogue if e["source"]["id"] == data["edition"]]
    texts = data["units"]
    refs = [u["ref"]["sid"] for u in texts if u["ref"]]
    if (
        data["version"] != 1
        or item["source"]["snapshot"] != data["snapshot"]
        or item["index"] != record["index"]
        or len(texts) != record["texts"]
        or len(data["exceptions"]) != record["omitted"]
        or sum(bool(u["conflict"]) for u in texts) != record["conflicts"]
        or any(u["conflict"] and u["ref"] for u in texts)
        or len(refs) != record["links"]
        or len(set(refs)) != record["verses"]
    ):
        raise ValueError("History and reader differ")
    return data, raw


def partition(data):
    bodies = {}
    for unit in data["units"]:
        body = encode(unit["paragraphs"])
        key = digest(body)
        unit.update(paragraphs=[], body=key)
        bodies[key] = body
    return encode(data), bodies


def release(pins, dist, catalogue):
    data, raw = approved(pins, catalogue)
    index, bodies = partition(data)
    key = digest(index)
    if key != json.loads((ROOT / "web/src/history-pin.json").read_bytes())["directory"]:
        raise ValueError("Changed History directory")
    folder = dist / "history"
    folder.mkdir()
    for name, body in bodies.items():
        (folder / f"{name}.json").write_bytes(body)
    (folder / f"index-{key}.json").write_bytes(index)
    (folder / f"collection-{digest(raw)}.json").write_bytes(raw)
    return f'<meta name="history-release" content="{key}">'
