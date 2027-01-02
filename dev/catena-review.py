"""Validate the private Catena packet against a packaged site and make a private review."""

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from empyreum.excerpts import check, digest, project, targets
from empyreum.patristic_parallels import writings


def build(site, packet):
    def load(name):
        return json.loads((packet / (name + ".json")).read_bytes())

    def payload(key):
        return json.loads(page.split(f'id="{key}">')[1].split("</script>")[0])

    page = (site / "index.html").read_text()
    records = payload("cosmos-connections")["items"]
    parallels = payload("semantic-links")
    allowed = targets(records, parallels)
    sources = {unit[2]: lines for unit, lines in writings(site)}
    items, contexts, batch = load("index"), load("contexts"), load("proposals")
    rows = batch["rows"]
    check(
        batch["version"] == 1 and all(r["state"] == "candidate" for r in rows),
        "Expected candidates",
    )
    shown = project(rows, allowed, sources)
    ids = {i["key"] for i in items}
    check(
        len(ids) == len(items) and set(shown) <= ids <= set(allowed),
        "Review scope changed",
    )
    missing = {i["key"] for i in items if "Source required" in i["flags"]}
    check(ids - set(shown) == missing, "Unexplained omission")
    check(
        set(contexts) == {r["key"] for r in rows if "start" in r["proof"]},
        "Context scope changed",
    )
    for row in rows:
        proof = row["proof"]
        if "start" in proof:
            t = contexts[row["key"]]
            check(
                0 <= proof["start"] < proof["end"] <= len(t)
                and t[proof["start"] : proof["end"]] == row["text"],
                "Span changed",
            )
        else:
            t = row.get("original", row["text"])
        check(digest(t.encode()) == proof["sha256"], "Evidence changed")
    return {"items": items, "rows": rows, "contexts": contexts}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("site", type=Path)
    cli.add_argument("packet", type=Path)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    for root in (ROOT, args.site.resolve()):
        check(
            not args.output.resolve().is_relative_to(root),
            "Keep review outside repo and site",
        )
    payload = build(args.site, args.packet)
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace(
        "<", r"\u003c"
    )
    template = Path(__file__).with_suffix(".html").read_text()
    with args.output.open("x", encoding="utf-8") as out:
        out.write(template.replace("__CATENA_DATA__", raw))
    print(len(payload["items"]), "targets,", len(payload["rows"]), "proposals")


if __name__ == "__main__":
    main()
