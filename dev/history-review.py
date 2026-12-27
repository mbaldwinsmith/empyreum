"""Wrap a verified local history projection as a single offline HTML file."""

import argparse
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOME = ROOT / ".local/history"
WEB = ROOT / "web"
parser = argparse.ArgumentParser()
parser.add_argument("--supplement", action="store_true")
extra = parser.parse_args().supplement
kind = "supplement" if extra else "history"
payload = (HOME / ("supplement.json" if extra else "review.json")).read_bytes()
pin = json.loads((WEB / f"src/{kind}-pin.json").read_text())
if hashlib.sha256(payload).hexdigest() != pin["sha256"] or b"<" in payload:
    raise ValueError("Unrecognised history projection")
script = subprocess.check_output(
    [
        "node_modules/.bin/esbuild",
        f"src/{kind}-preview.ts",
        "--bundle",
        "--minify",
        "--platform=browser",
        "--target=es2022",
    ],
    cwd=WEB,
).decode()
css = (WEB / "src/history.css").read_text()
page = (
    """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>History · Empyreum</title>
<style>
:root { color-scheme:dark; font:1rem/1.6 system-ui; background:#0b1224; color:#f6f4ec }
* { box-sizing:border-box }
body { max-width:49rem; margin:auto; padding:clamp(.9rem,4vw,2.6rem) }
header { color:#ffda83; font:1.65rem Georgia,serif; letter-spacing:.14em; padding-block:1rem; border-bottom:1px solid #425572 }
button,select,input { font:inherit; color:inherit; border:1px solid #8197b6; background:#15263e; border-radius:.6rem; padding:.55rem .8rem; text-align:left }
button:hover { background:#234161 }
:focus-visible { outline:3px solid #ffda83; outline-offset:2px }
.hist article { background:#101e35; padding:1rem; border-radius:.8rem }
.hist .hist-text { margin-top:2rem; color:#fff7e6 }
.hist a { display:inline-block; padding-block:.3rem }
</style><style>"""
    + css
    + """</style></head>
<body><header>EMPYREUM</header><main>Opening History…</main>
<script type="application/json" id="history-data">""".replace(
        'id="history-data"', 'id="supplement"' if extra else 'id="history-data"'
    )
    + payload.decode()
    + "</script><script>"
    + script
    + "</script></body></html>"
)
if extra:
    page = page.replace(
        "History · Empyreum", "Early writings and the Liturgical Year · Empyreum", 1
    ).replace("Opening History…", "Opening review…", 1)
(HOME / ("Empyreum-Review.html" if extra else "Empyreum-History.html")).write_bytes(
    page.encode()
)
