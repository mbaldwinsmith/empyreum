"""Prepare date-specific references for private comparison without lectionary prose."""

import json
from datetime import date
from urllib.parse import urlparse

from .apostolic import project
from .reception import ROOT, SITE, addresses, checked, digest, encode


def ranges(parts, code, chapter, native, book, source):
    end = 0
    links = []
    for a, b in parts:
        if not (type(a) is type(b) is int and end < a <= b <= 1000):
            raise ValueError("Invalid or overlapping range")
        segments = [native.get((code, str(chapter), str(n))) for n in range(a, b + 1)]
        if not all(segments):
            raise ValueError("Unresolved verse inside reading")
        route = [
            "#v1",
            source["edition"],
            source["snapshot"],
            "r" if a < b else "v",
            "segment:" + segments[0],
        ]
        if a < b:
            route.append("segment:" + segments[-1])
        links.append(
            dict(
                label=f"{book} {chapter}:{a}" + (f"–{b}" if a != b else ""),
                hash="/".join(route),
            )
        )
        end = b
    if not links:
        raise ValueError("No passage")
    return links


def calendar(entries, source, native, names):
    for use in entries:
        if (
            not all(use[k].strip() for k in ["rite", "jurisdiction", "basis", "cycle"])
            or not use["services"]
        ):
            raise ValueError("Incomplete calendar")
        for service in use["services"]:
            day = date.fromisoformat(service["date"])
            if (
                str(day) != service["date"]
                or service["type"] not in ["Fixed", "Movable"]
                or not service["feast"].strip()
                or not service["name"].strip()
                or not service["readings"]
                or urlparse(service["url"]).scheme != "https"
                or not urlparse(service["url"]).hostname
            ):
                raise ValueError("Incomplete observance")
            service["passages"] = [
                dict(
                    role=role,
                    links=ranges(parts, code, ch, native, names[code], source),
                )
                for role, code, ch, parts in service["readings"]
            ]
    return entries


def build(home):
    source = json.loads((ROOT / "sources/reception.json").read_bytes())
    path = SITE / "scripture" / source["snapshot"].split(":")[1] / "index.json"
    names = {
        code: name
        for code, name, _, _ in json.loads(
            checked(path, source["index_sha256"]).read_bytes()
        )
    }
    original = (home / "calendar.json").read_bytes()
    uses = calendar(json.loads(original), source, addresses(source, SITE), names)
    payload = encode(
        dict(
            version=1,
            edition=source["edition"],
            snapshot=source["snapshot"],
            editionName=source["editionName"],
            calendar=uses,
            texts=project(home),
        )
    )
    (home / "supplement.json").write_bytes(payload)
    print(digest(payload), len(payload))


if __name__ == "__main__":
    build(ROOT / ".local/history")
