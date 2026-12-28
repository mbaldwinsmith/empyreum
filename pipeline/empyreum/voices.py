"""Reconstruct the 851 approved reading units from pinned source slices."""
import hashlib
import json
import shutil
import time
import zipfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[2]


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode()


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


class Writing(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.omit = None
        self.closed = False
        self.active = False

    def handle_starttag(self, tag, attrs):
        if self.omit:
            return
        if tag == "article":
            self.active = True
        if tag in ("section", "sup", "h1"):
            self.omit = tag
        if tag in ("br", "p", "h2", "h3", "div", "li"):
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag == self.omit:
            self.omit = None
        if tag == "article" and self.active and not self.omit:
            self.active = False
            self.closed = True

    def handle_data(self, s):
        if self.active and not self.omit:
            self.parts.append(s.replace("\n", " "))

    def extract(self, s):
        self.feed(s)
        self.close()
        return [
            " ".join(p.split()) for p in "".join(self.parts).splitlines() if p.strip()
        ]


def archive(store, commit, fetch):
    path = store / f"writings-{commit}.zip"
    if not path.exists() and fetch:
        url = "https://codeload.github.com/HistoricalChristianFaith/Writings-Database/zip/" + commit
        for attempt in range(3):
            try:
                temp = path.with_suffix(".part")
                with urlopen(url, timeout=120) as src, temp.open("wb") as dst:
                    shutil.copyfileobj(src, dst)
                if not zipfile.is_zipfile(temp):
                    raise ValueError("Invalid writings download")
                temp.replace(path)
                break
            except (OSError, ValueError):
                if attempt == 2:
                    raise
                time.sleep(3)
    return zipfile.ZipFile(path)


def project(manifest, source, output):
    commit = manifest["commit"]
    units, full, seen = [], {}, set()
    previous, text = None, ""
    for row in manifest["units"]:
        path = row["path"]
        if "plain" in row:
            # Two Ephrem pages have no article wrapper.
            body = row["plain"]
        else:
            if previous != path:
                page = source.read(f"Writings-Database-{commit}/{path}").decode()
                text = "\n\n".join(Writing().extract(page))
                previous = path
            body = "".join(text[i:i+n] for i, n in row["ranges"])
        if not body or digest(body.encode()) != row["digest"] or row["revision"] in seen:
            raise ValueError("Changed or duplicate reading: " + path)
        seen.add(row["revision"])
        lines = body.split("\n\n")
        raw = encode(lines)
        key = digest(raw)
        (output / (key + ".json")).write_bytes(raw)
        full[key] = lines
        units.append(dict(
            digest=row["revision"], title=row["title"], body=key, paragraphs=[],
            credit=row["author"] + " · " + row["edition"],
            url="https://github.com/HistoricalChristianFaith/Writings-Database/blob/"
                + commit + "/" + quote(path),
            voice=dict(author=row["author"], folder=path.split("/")[0],
                       **{k: row[k] for k in ("status", "flags", "related", "group",
                                               "reference", "witness")}),
            ref=None, conflict=None, compared=False, number=len(units)+1,
            section="", volume=0,
        ))
    if len(full) != 851:
        raise ValueError("Incomplete collection")
    bulk = encode(full)
    index = encode(dict(units=units, bulk=digest(bulk)))
    (output / (digest(bulk) + ".json")).write_bytes(bulk)
    (output / (digest(index) + ".json")).write_bytes(index)
    return digest(index)


def release(pins, dist, store, fetch):
    pin = json.loads((ROOT / "web/src/voices-pin.json").read_bytes())
    raw = (pins / "voices.json").read_bytes()
    if digest(raw) != pin["accepted"] or pin["accepted"] in pin["withdrawn"]:
        raise ValueError("No active Voices approval")
    data = json.loads(raw)
    output = dist / "voices"
    output.mkdir()
    with archive(store, data["commit"], fetch) as source:
        stamp = project(data, source, output)
    if stamp != pin["directory"]:
        raise ValueError("Changed Voices directory")
    return f'<meta name="voices-release" content="{stamp}">'
