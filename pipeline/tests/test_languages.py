import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_language_pins_and_separate_rights():
    register = json.loads((ROOT / "sources/languages.json").read_text(encoding="utf8"))
    pins = json.loads((ROOT / "dev/import-kit/langs/pins.json").read_text())
    assert register["version"] == 1
    rows = register["sources"]
    assert len(rows) == len({s["id"] for s in rows}) == 4
    assert {s["pilot"] for s in rows} == set(pins)
    expected = {
        "heb.xml": ("he", "Hebr", "rtl"),
        "grc.txt": ("grc", "Grek", "ltr"),
        "lxx.txt": ("grc", "Grek", "ltr"),
        "lat.zip": ("la", "Latn", "ltr"),
    }
    for row in rows:
        pin = pins[row["pilot"]]
        assert (
            tuple(row[k] for k in ("language", "script", "direction"))
            == expected[row["pilot"]]
        )
        if row["pilot"] == "lat.zip":
            assert row["revision"] == pin["sha256"]
        else:
            assert f"/{row['revision']}/" in pin["url"]
            assert row["revision"] in row["terms"][0]
        if row["pilot"] == "grc.txt":
            assert row["textRevision"] in row["terms"][1]
        assert all(url.startswith("https://") for url in row["terms"])
        for field in (
            "edition",
            "tokenisation",
            "references",
            "credit",
            "text",
            "annotations",
            "indexes",
            "offline",
        ):
            assert row[field].strip()
