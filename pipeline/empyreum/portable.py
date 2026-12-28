"""Package the checked web build with one local reading bundle, outside web/dist."""

import argparse
import re
from pathlib import Path

from pydantic import TypeAdapter

from .bundle import ROOT, Bundle
from .study import Study


def inline(html: str, assets: Path, raw: str):
    TypeAdapter(Bundle | Study).validate_json(raw)
    script = r'<script type="module" crossorigin src="(?:\.|/empyreum)/assets/(index-[\w-]+\.js)"></script>'
    style = r'<link rel="stylesheet" crossorigin href="(?:\.|/empyreum)/assets/(index-[\w-]+\.css)">'
    [js] = re.findall(script, html)
    [css] = re.findall(style, html)
    code = (assets / js).read_text(encoding="utf-8")
    sheet = (assets / css).read_text(encoding="utf-8")
    if "</script" in code.lower() or "</style" in sheet.lower():
        raise ValueError("Build cannot be inlined safely")
    # A source string containing a closing tag must remain JSON, even on file://.
    data = raw.replace("<", r"\u003c")
    attached = f'<script type="application/json" id="local-readings">{data}</script>'
    html = re.sub(style, lambda _: f"<style>{sheet}</style>", html)
    return re.sub(
        script, lambda _: attached + f'<script type="module">{code}</script>', html
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", type=Path, default=ROOT / ".local")
    parser.add_argument("--study", action="store_true")
    args = parser.parse_args()
    dist = ROOT / "web/dist"
    dest = args.store / (
        "Empyreum-Study.html" if args.study else "Empyreum-Reader.html"
    )
    if dest.resolve().is_relative_to((ROOT / "web").resolve()):
        raise ValueError("Choose a private directory outside the public web build")
    result = inline(
        (dist / "index.html").read_text(encoding="utf-8"),
        dist / "assets",
        (
            args.store
            / ("Empyreum-Study.json" if args.study else "Empyreum-Readings.json")
        ).read_text(encoding="utf-8"),
    )
    dest.write_text(result, encoding="utf-8")
    print(dest)


if __name__ == "__main__":
    main()
