"""Build a private J04 speech check from one packaged, approved Scripture reader.

Example (from the root, with FFmpeg's flite filter):
python dev/audio-preview.py web/dist/scripture/<snapshot>/read.html DAN 3 57 58 /tmp/reading
No file is added to the site. Review rights and pronunciation before release.
"""
import argparse
import base64
import hashlib
import html
import json
import re
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("reader", type=Path)
parser.add_argument("book")
parser.add_argument("chapter")
parser.add_argument("labels", nargs="+")
parser.add_argument("output", type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
pins = json.loads((root / "sources/alpha/release.json").read_bytes())
match = re.search(r'id="local-readings">(.*?)</script>', args.reader.read_text(), re.S)
if not match:
    raise ValueError("Expected an offline edition")
edition, = json.loads(match[1])["editions"]
pin = pins[edition["source"]["id"].removeprefix("edition:")]
encoded = json.dumps(edition, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
if hashlib.sha256(encoded.encode()).hexdigest() != pin["batch"]["sha256"]:
    raise ValueError("Unrecognised text batch")
book, = [b for b in edition["books"] if b["code"] == args.book]
chapter, = [c for c in book["chapters"] if c["label"] == args.chapter]
lines = []
for label in args.labels:
    verse, = [v for v in chapter["verses"] if v["label"] == label and v["kind"] == "text"]
    lines.append(verse["text"])
title = html.escape(book["name"] + " " + args.chapter + ":" + ", ".join(args.labels))
args.output.mkdir(exist_ok=False)
(args.output / "transcript.txt").write_text("\n".join(lines), encoding="utf-8")
subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i",
                "flite=textfile=transcript.txt:voice=slt", "-af", "atempo=0.88",
                "reading.wav"], cwd=args.output, check=True)
audio = (args.output / "reading.wav").read_bytes()
transcript = "".join(f"<p>{html.escape(line)}</p>" for line in lines)
(args.output / "index.html").write_text(f"""<!doctype html>
<html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · Empyreum</title>
<style>body{{max-width:36rem;margin:8vh auto;padding:1rem;color:#edf3fa;background:#0d182b;
font:1.3rem/1.6 Georgia,serif}}h1{{color:#ffdb8f}}audio{{width:100%}}
footer,small{{overflow-wrap:anywhere;font:1rem/1.6 system-ui;color:#bcd1e8}}</style>
<main><small>EMPYREUM · PRIVATE LISTENING TEST</small><h1>{title}</h1>
<audio controls preload="none" aria-label="Spoken reading" src="data:audio/wav;base64,{base64.b64encode(audio).decode()}"></audio>
{transcript}</main><footer>{html.escape(pin['notice'])}
<p>CMU Flite · SLT synthetic speech via FFmpeg, slowed to 88%. For local review only.
Source basis · <a href="https://github.com/festvox/flite/blob/master/COPYING">Flite licence</a> and <a href="https://www.isca-archive.org/ssw_2004/kominek04b_ssw.pdf">Kominek and Black, CMU ARCTIC, 2004</a>. Verify the spoken reading and redistribution scope before release.</p>
Text batch · {pin['batch']['sha256']}<br>Audio SHA-256 · {hashlib.sha256(audio).hexdigest()}</footer></html>""", encoding="utf-8")
