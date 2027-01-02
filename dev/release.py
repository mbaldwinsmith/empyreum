"""Build a versioned release from a verified Pages staging directory. Never deploy."""

import argparse
import hashlib
import json
import re
import shutil
from pathlib import Path
from urllib.parse import quote
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "sources"
POLICY = ROOT / "dev/release-policy.json"
META = "release"
MANIFEST = "release/manifest.json"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def load(p):
    return json.loads(p.read_bytes())


def dump(obj):
    return (
        json.dumps(obj, sort_keys=True, ensure_ascii=False, indent=2) + "\n"
    ).encode()


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def inventory(site):
    files = {}
    for p in sorted(site.rglob("*")):
        require(not p.is_symlink(), f"Unexpected symlink {p}")
        if not p.is_dir():
            require(p.is_file(), f"Unexpected asset {p}")
            files[p.relative_to(site).as_posix()] = digest(p.read_bytes())
    return files


def sections(files):
    groups = {}
    for name, sha in files.items():
        group = name.split("/")[0] if "/" in name else "root"
        groups.setdefault(group, {})[name] = sha
    return {key: digest(dump(group)) for key, group in groups.items()}


def embedded(site, key):
    html = (site / "index.html").read_text()
    return json.loads(re.search('id="' + key + '">(.*?)</script>', html, re.DOTALL)[1])


def offline(site):
    home = site / "offline"
    manifest = load(home / "versions.json")
    pins = load(SRC / "alpha/release.json")
    allowed = {}
    for name, pin in pins.items():
        stamp = pin["batch"]["snapshot"].split(":")[1]
        raw = (site / "scripture" / stamp / "read.html").read_bytes()
        require(
            pin["notice"].strip() and pin["notice"].encode() in raw,
            f"Missing notice for {name}",
        )
        allowed[name] = digest(raw)
    listening = SRC / "alpha/listening.json"
    if listening.is_file():
        require(
            digest(listening.read_bytes())
            == "d0200bc4836633fb688f402276c1da79e3eacacc879ce17167018468cb19487d",
            "Unapproved listening evidence",
        )
        entry = load(listening)
        key = entry["key"]
        page = (home / (key + ".html")).read_bytes()
        require(
            not listening.with_suffix(".mp3").exists()
            and b"data:audio" not in page
            and b"<audio" not in page,
            "Withdrawn audio",
        )
        require(
            digest(page)
            == "52ab5c21b0e1d41c9c0174a847de5f9425d08cd425527cf09a78bdd5a51805fb",
            "Changed listening journey",
        )
        allowed[key] = digest(page)
    if (home / "song.pack").is_file():
        approved = {
            c.get("code") for c in embedded(site, "cosmos-connections")["items"]
        }
        require({"M1", "M2", "M3"} <= approved, "Missing trail evidence")
        allowed["song"] = digest((home / "song.pack").read_bytes())
    require(
        manifest == {"version": 1, "packs": allowed},
        "Unexpected offline payload or revision",
    )
    return allowed


def credits(site):
    # Resolve credits against the exact exported revisions. Store identifiers, not reading text.
    registry = {}

    def add(key, credit, url, terms, **details):
        require(
            key not in registry and credit.strip() and url and terms,
            f"Missing or duplicate credit {key}",
        )
        registry[key] = dict(credit=credit, source=url, terms=terms, **details)

    for row in load(SRC / "editions.json"):
        pin = load(SRC / "alpha/release.json")[row["id"]]
        add(
            row["id"],
            row["credit"],
            row["terms"],
            row["uses"],
            notice=pin["notice"],
            revision=pin["batch"]["snapshot"],
            changes=row["changes"],
            offline=True,
        )
    entry = load(SRC / "alpha/listening.json")
    add(
        entry["key"],
        entry["edition"],
        [entry["source"], entry["text"]],
        entry["permission"],
        notice=entry["rights"],
        revision=digest((SRC / "alpha/listening.json").read_bytes()),
        offline=True,
        changes="Text excerpt and approved Greek word study",
    )
    languages = load(SRC / "languages.json")["sources"]
    require(
        [e["source"] for e in load(site / "words/index.json")["editions"]] == languages,
        "Language register mismatch",
    )
    for r in languages:
        add(
            r["id"],
            r["credit"],
            r["terms"],
            [r[k] for k in ["text", "annotations", "indexes", "offline"]],
            revision=r["revision"],
            changes=r["tokenisation"],
            offline=False,
        )
    network = embedded(site, "network")["source"]
    add(
        "OpenBible",
        network["credit"],
        network["terms"],
        "CC BY · ranges expanded and indexed",
        revision=network["sha256"],
    )
    guide = embedded(site, "guide")
    step = guide["step"]
    add("STEP", step["credit"], step["source"], step["terms"], revision=step["sha256"])
    add(
        "SermonIndex",
        "SermonIndex · Early Church Fathers, Scripture Citation Index",
        "https://huggingface.co/datasets/sermonindex/early-church-fathers",
        "CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/ · selected references grouped by address",
    )
    history = load(SRC / "history.json")
    witness = "https://github.com/HistoricalChristianFaith/Writings-Database/"
    add(
        "Historical Christian Faith",
        "Historical Christian Faith · Writings Database",
        witness + "tree/" + history["commit"],
        "Historical texts identified as public domain by the register. Selected English readings with editorial divisions and links. Retain translator and witness credits.",
    )
    records = []

    def record(key, credit, source, **details):
        require(key and credit and source, f"Incomplete record {key}")
        records.append(dict(id=key, credit=credit, source=source, **details))

    if 'id="catena-excerpts">' in (site / "index.html").read_text():
        for key, item in embedded(site, "catena-excerpts").items():
            record(
                "catena/" + key,
                item["credit"],
                item["source"],
                speaker=item["speaker"],
                locator=item["locator"],
                rendering=item["rendering"],
                basis=item["basis"],
                revision=digest(dump(item)),
            )
    for item in embedded(site, "cosmos-connections")["items"]:
        record(
            item["id"],
            item["citation"],
            item["source"] or [v[1] for v in item["passages"]] or item["see"],
            revision=item["revision"],
            additional=item.get("sources", []),
        )
    for p in guide["profiles"]:
        record("profile/" + p["key"], p["title"], p["url"])
    for trail in guide["trails"]:
        for card in trail["cards"]:
            facet = guide["layers"]["cards"][card["id"]]
            record(
                "guide/" + card["id"],
                " · ".join(facet[1:]),
                card["links"] or [v[1] for v in card["refs"]],
                revision=card["revision"],
            )
    archive = load(next(site.glob("history/index-*.json")))
    for unit in archive["units"]:
        record("history/" + unit["digest"], unit["credit"], unit["url"])
    for i, period in enumerate(archive["periods"]):
        for j, date in enumerate(period.get("dates", [])):
            record(f"date/{i}/{j}", date["credit"], date["url"])
    voices = load(SRC / "alpha/voices.json")
    for i, v in enumerate(voices["units"]):
        record(
            f"voice/{i}",
            v["author"] + " · " + v["edition"],
            witness + "blob/" + voices["commit"] + "/" + quote(v["path"]),
            revision=v["revision"],
            witness=v["witness"],
        )
    early = load(next(site.glob("early-*.json")))
    for i, t in enumerate(early["texts"]):
        record(f"early/{i}", t["credit"], [l["url"] for l in t["links"]])
    for i, calendar in enumerate(early["calendar"]):
        for j, service in enumerate(calendar["services"]):
            record(f"service/{i}/{j}", calendar["jurisdiction"], service["url"])
    book = load(ROOT / "web/src/incarnation.json")
    record("incarnation", book["credit"], book["source"], revision=book["sha256"])
    return registry, records, guide["credits"]


def notices(site):
    registry, records, guide = credits(site)
    lines = [
        "# Empyreum · Credits",
        "## Software",
        "Empyreum code uses the MIT licence. Imported texts, annotations, indexes and external publications retain their own terms.",
        (ROOT / "LICENSE").read_text(),
    ]
    deps = {}
    for key, pin in load(ROOT / "web/package-lock.json")["packages"].items():
        if not key or pin.get("dev") or pin.get("optional"):
            continue
        directory = ROOT / "web" / key
        path = next(
            p
            for p in directory.iterdir()
            if p.name.lower() in ("license", "license.txt", "license.md")
        )
        notice = path.read_text().strip()
        require(notice and pin.get("license"), f"Missing licence {key}")
        deps[key] = {"version": pin["version"], "license": pin["license"]}
        lines.extend(["### " + key.split("/")[-1] + " " + pin["version"], notice])
    lines.extend(
        [
            "## Texts and data",
            "The downloadable library includes three registered English editions, the approved reading trail and a World English Bible text excerpt. External citations identify sources. They do not grant permission to copy those works.",
        ]
    )
    for key, r in registry.items():
        lines.extend(
            [
                "### " + key,
                r["credit"],
                str(r["source"]),
                str(r["terms"]),
                r.get("notice", ""),
            ]
        )
    lines.extend(
        [
            "## Catena",
            "The reader identifies historical English editions and Empyreum machine translations separately. Preserve each speaker, source, edition and qualification in credits.json and the reader. The code licence does not grant rights over other editions or site material.",
            "## Guided readings",
            *guide,
            "See credits.json for individual citations and licences.json for the register. Scripture addresses inherit the edition credit of their snapshot.",
        ]
    )
    return {
        "ATTRIBUTIONS.md": "\n\n".join(lines).encode(),
        "licences.json": dump({"code": deps, "content": registry}),
        "credits.json": dump(records),
    }


def verify(site, expected):
    raw = (site / MANIFEST).read_bytes()
    require(digest(raw) == expected, "Manifest checksum mismatch")
    actual = inventory(site)
    del actual[MANIFEST]
    require(
        actual == json.loads(raw)["files"],
        "Missing, modified or additional release file",
    )


def package(source, out, version):
    require(re.fullmatch("[0-9a-f]{40}", version), "Expected full commit")
    require(
        not out.exists() and not out.resolve().is_relative_to(source.resolve()),
        "Use a new output directory outside the site",
    )
    allowed = offline(source)
    files = inventory(source)
    policy = load(POLICY)
    check_policy(files, policy)
    generated = notices(source)
    target = out / "empyreum"
    shutil.copytree(source, target)
    meta = target / META
    meta.mkdir()
    for name, raw in generated.items():
        (meta / name).write_bytes(raw)
    shutil.copy(ROOT / "dev/restore.md", meta / "RESTORE.md")
    # Never carry a past review onto a different publication policy.
    review = ROOT / "dev/release-review.md"
    if f"Policy SHA-256 `{digest(POLICY.read_bytes())}`" in review.read_text():
        shutil.copy(review, meta / "REVIEW.md")
    (meta / "NOTES.md").write_text(
        f"""# Empyreum · {version}

## Coverage

The offline library contains the three registered English editions, the
Benedicite trail and the text of John 1:1–14. The full Cosmos requires a
connection. Consult ATTRIBUTIONS.md, licences.json (source register) and
credits.json (per-record evidence) for provenance and limits.

## Verification

The package builder checked the publication policy, required notices and
offline inventory. The manifest identifies the files covered by those checks.
Compare its digest with SHA256SUMS from the trusted build. Consult the
matching workflow run for browser checks and performance.log for measurements.
Physical device and reader acceptance are separate from automated checks.

## Updating

No conversion of bookmarks, notes or saved connections is required for
reader database v2. Close older tabs before editing. Update saved editions
in the offline library while connected. The John reading is text only.
See RESTORE.md before attempting recovery.
"""
    )
    raw = dump(
        {"schema": 1, "commit": version, "files": inventory(target), "offline": allowed}
    )
    (target / MANIFEST).write_bytes(raw)
    verify(target, digest(raw))
    name = f"empyreum-{version}.zip"
    with ZipFile(out / name, "w") as z:
        for path in sorted(target.rglob("*")):
            if path.is_file():
                info = ZipInfo(path.relative_to(out).as_posix())
                info.external_attr = 0o100644 << 16
                z.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED)
    (out / "SHA256SUMS").write_text(
        f"{digest((out / name).read_bytes())}  {name}\n{digest(raw)}  empyreum/{MANIFEST}\n"
    )
    print((out / "SHA256SUMS").read_text())


def check_policy(files, policy):
    actual = sections(files)
    changed = [
        k for k in sorted(set(actual) | set(policy)) if actual.get(k) != policy.get(k)
    ]
    if changed:
        print("Candidate section hashes for review", dump({k: actual.get(k) for k in changed}).decode())
        if "index.html" in files:
            print("Candidate index.html", files["index.html"])
    require(not changed, "Unapproved release sections: " + ", ".join(changed))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path)
    parser.add_argument("--version")
    parser.add_argument("--out", type=Path)
    parser.add_argument("--verify")
    parser.add_argument("--inspect", action="store_true")
    args = parser.parse_args()
    if args.inspect:
        print(dump(sections(inventory(args.site))).decode(), end="")
    elif args.verify:
        verify(args.site, args.verify)
    elif args.version and args.out:
        package(args.site, args.out, args.version)
    else:
        parser.error("Specify --inspect, --verify SHA or --version SHA --out DIR")
