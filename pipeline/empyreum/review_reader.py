"""Import citations and place hypotheses into a private, script-free study reader."""

import argparse
import hashlib
import json
import sqlite3
import tempfile
from contextlib import closing
from html import escape
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field, HttpUrl, model_validator

from .database import connect, migrate
from .discovery import ROOT
from .research import Input, Text, investigate, witness


class Citation(Input):
    title: Text
    locator: Text
    url: HttpUrl

    @model_validator(mode="after")
    def safe(self):
        if self.url.scheme != "https" or self.url.username or self.url.password:
            raise ValueError("Use a public HTTPS citation")
        return self


class Site(Input):
    name: Text
    basis: Text
    source: Citation


class Place(Input):
    kind: Literal["place"]
    address: Text
    entity: Text
    occurrence: Text
    sites: list[Site] = Field(min_length=2)

    @model_validator(mode="after")
    def alternatives(self):
        if len({s.name.casefold() for s in self.sites}) != len(self.sites):
            raise ValueError("Duplicate site")
        return self


class Commentary(Input):
    kind: Literal["commentary"]
    address: Text
    source: Citation
    route: Literal["direct", "anthology"]
    credited: Text
    translator: Text
    editor: Text
    compiler: Text | None = None
    rights: Literal["citation-only"]
    qualification: Text

    @model_validator(mode="after")
    def chain(self):
        if (self.route == "anthology") != bool(self.compiler):
            raise ValueError("Only an anthology requires a compiler")
        return self


class Study(Input):
    version: Literal[1]
    checked: Text
    entries: list[Annotated[Place | Commentary, Field(discriminator="kind")]] = Field(
        min_length=1
    )


def citation(source):
    return (
        f'<a href="{escape(str(source.url))}" rel="noreferrer">{escape(source.title)} ↗</a>'
        f" · {escape(source.locator)}"
    )


def commentary(db, item):
    src = item.source
    via = "Compiled by " + item.compiler if item.compiler else ""
    record = dict(
        kind="Fathers",
        edition=f"{src.title} · {item.translator} · {item.editor} · {src.url}",
        locator=src.locator,
        attribution=("Attributed to " if via else "By ") + item.credited,
        context=f"Citation only. Read {src.locator} in {src.title}. {item.qualification}",
        trail=str(src.url),
        intermediary=via,
    )
    identity = investigate(db, "register", data=record)
    label = (
        "Anthology · transmitted attribution"
        if via
        else "Continuous work · direct citation"
    )
    return (
        f"<h3>{label}</h3><p>{escape(record['attribution'])}</p>"
        + (f"<p>{escape(via)}</p>" if via else "")
        + f"<p>Translation · {escape(item.translator)}<br>Edition · {escape(item.editor)}</p>"
        + f'<p>{citation(src)}</p><p class="caution">{escape(item.qualification)}</p>'
        + f"<small>{identity}</small>"
    )


def place(discovery, item):
    row = discovery.execute(
        "SELECT name,line FROM entity WHERE id=? AND category='PLACE' AND excluded=0",
        (item.entity,),
    ).fetchone()
    if (
        not row
        or not discovery.execute(
            "SELECT 1 FROM form JOIN occurrence USING(line) WHERE entity=? AND address=?",
            (item.entity, item.occurrence),
        ).fetchone()
    ):
        raise ValueError("Unknown or ambiguous place identity")
    pin = json.loads(
        discovery.execute(
            "SELECT metadata FROM provenance WHERE file='TIPNR.txt'"
        ).fetchone()[0]
    )
    if pin != json.loads((ROOT / "sources/discovery.json").read_bytes())["TIPNR.txt"]:
        raise ValueError("Stale entity source")
    sites = "".join(
        f"<h3>{escape(s.name)}</h3><p>{escape(s.basis)}</p><p>{citation(s.source)}</p>"
        for s in item.sites
    )
    return (
        f'<h2>{escape(row[0])}</h2><p class="caution">Disputed location. Each site is a proposal. No site is selected.</p>'
        + sites
        + f"<small>{escape(item.entity)} · {escape(item.occurrence)} · TIPNR line {row[1]} · {escape(pin['credit'])}. "
        + '<a href="https://STEPBible.github.io/STEPBible-Data" rel="noreferrer">STEP data</a>. '
        + "Identity only. The site proposals are separate.</small>"
    )


def render(db, discovery, study):
    blocks = []
    for item in study.entries:
        sid = investigate(db, "scripture", data={"address": item.address})
        text = witness(db, sid)
        body = (
            place(discovery, item) if isinstance(item, Place) else commentary(db, item)
        )
        blocks.append(
            f"<section><h2>{escape(item.address)}</h2><blockquote>{escape(text['context'])}</blockquote>"
            f"<small>{escape(text['edition'])} · {escape(text['snapshot'])}</small>{body}</section>"
        )
    return (
        """<!doctype html><html lang="en-GB"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Empyreum · Witnesses</title>
<style>
body{background:#091225;color:#f5f2ea;font:1.05rem/1.55 system-ui;max-width:43rem;margin:5vh auto;padding:0 6vw;overflow-wrap:anywhere}
h1,h2,blockquote{font:normal 1.65rem/1.4 Georgia,serif}h1{font-size:2.5rem}h1,h3,a{color:#ffda86}
section{border-top:1px solid #54617a;padding:1.5rem 0;margin-top:2rem}blockquote{margin:1em 0;font-size:1.3rem}
small{color:#c1d0ea}.caution{padding-left:1rem;border-left:3px solid #bdacfd}
@media print{body{background:white}body,small,h1,h3,a{color:black}a::after{content:' ' attr(href)}section{break-inside:avoid}}
</style><main><h1>Empyreum · Witnesses</h1>
<p>Private study · Citation records awaiting review · """
        + escape(study.checked)
        + "</p><p>Compare the sources for each identification or attribution. The Scripture passage supplies context for the comparison.</p>"
        + "".join(blocks)
        + "</main></html>"
    )


def build(store: Path, path: Path):
    store = store.resolve()
    if store.is_relative_to(ROOT) and not store.is_relative_to(ROOT / ".local"):
        raise ValueError("Use a private store")
    catalogue = store / "catalogue.sqlite"
    if not catalogue.is_file() or catalogue.is_symlink():
        raise ValueError("No private catalogue")
    study = Study.model_validate_json(path.read_bytes())
    with (
        closing(connect(catalogue)) as db,
        closing(
            sqlite3.connect(
                (store / "discovery.sqlite").as_uri() + "?mode=ro", uri=True
            )
        ) as disc,
    ):
        migrate(db)
        with db:
            body = render(db, disc, study).encode()
    out = store / ("witnesses-" + hashlib.sha256(body).hexdigest() + ".html")
    with tempfile.TemporaryDirectory(dir=store) as tmp:
        temp = Path(tmp) / "reader.html"
        temp.write_bytes(body)
        temp.replace(out)
    return out


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--store", required=True, type=Path)
    p.add_argument("--input", required=True, type=Path)
    args = p.parse_args()
    print(build(args.store, args.input).name)
