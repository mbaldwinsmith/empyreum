"""Reconcile a local reception build against the unmodified inputs and reader."""

import hashlib
import json
import os
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STORE = Path(os.environ.get("EMPYREUM_RECEPTION", ROOT / ".local/fathers"))
PACK = (STORE / "reception.json").read_bytes()
DATA = json.loads(PACK)


def test_private_review_copy():
    html = (STORE / "Empyreum-Sources.html").read_bytes()
    marker = b'<script type="application/json" id="reception-data">'
    assert html.count(marker) == 1
    assert html.split(marker)[1].split(b"</script>")[0] == PACK
    for path in ["web/src/packet.json", "sources/reception-review.json"]:
        assert (
            hashlib.sha256(PACK).hexdigest()
            == json.loads((ROOT / path).read_bytes())["sha256"]
        )
    assert len(DATA["links"]) == 38
    councils = [row[2].split(" · ")[0] for row in DATA["links"] if row[0] == "Councils"]
    assert len(councils) == 15 and len(set(councils)) == 7
    assert b'"quotation":' not in html
    assert not any(
        p.name.startswith(("Empyreum-Sources", "reception."))
        for p in (ROOT / "web/dist").rglob("*")
    )


def test_every_row():
    db = sqlite3.connect(f"file:{STORE / 'reception.sqlite'}?mode=ro", uri=True)
    try:
        assert db.execute("pragma integrity_check").fetchall() == [("ok",)]
        assert not db.execute("pragma foreign_key_check").fetchall()
        assert db.execute("select count(*) from section").fetchone() == (3539,)
        private = {r[0]: r[1:] for r in db.execute("select * from citation")}
    finally:
        db.close()
    index = {}
    for name, code, c, v, _, rows in DATA["groups"]:
        for ident, a, w in rows:
            assert ident not in index
            index[ident] = (
                f"{name} {c}:{v}",
                code,
                DATA["authors"][a],
                DATA["works"][w],
            )
    assert len(private) == len(index) == 68240
    with (STORE / "quotation.jsonl").open("rb") as stream:
        for line in stream:
            row = json.loads(line)
            key = row["id"]
            ref, code, who, title = index.pop(key)
            assert (ref, code, who) == (row["reference"], row["book"], row["father"])
            if key in (45943, 54152):
                assert not title
                assert row["source_work"][:60].encode() not in PACK
            else:
                assert title == row["source_work"]
            assert private.pop(key) == (
                ref,
                who,
                title,
                hashlib.sha256(line).hexdigest(),
            )
    assert not index and not private


def test_address_comparison():
    # Use the downloadable reading text independently of the online address index.
    snapshot = DATA["snapshot"].split(":")[1]
    page = (ROOT / "web/dist/scripture" / snapshot / "read.html").read_text()
    marker = '<script type="application/json" id="local-readings">'
    [bookset] = json.loads(page.split(marker)[1].split("</script>")[0])["editions"]
    assert bookset["source"]["snapshot"] == DATA["snapshot"]
    text = {
        (b["code"], ch["label"], v["label"]): v
        for b in bookset["books"]
        for ch in b["chapters"]
        for v in ch["verses"]
    }
    absent = notes = 0
    for _, code, c, v, sid, entries in DATA["groups"]:
        native = {"NAH": "NAM", "SOS": "SNG"}.get(code, code)
        row = text.get((native, str(c), str(v)))
        if not row:
            assert not sid
            absent += len(entries)
        elif row["kind"] != "text":
            assert not sid
            notes += len(entries)
        else:
            assert sid and "segment:" + sid == row["id"]
    assert (absent, notes) == (108, 9)
