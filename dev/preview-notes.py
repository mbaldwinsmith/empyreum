"""Validate the review packet. Optionally create a separate, local review site."""

import argparse
import json
import runpy
import shutil
from hashlib import sha256
from pathlib import Path

helpers = runpy.run_path(
    str(Path(__file__).resolve().parents[1] / "pipeline/empyreum/word_notes.py")
)
validate = helpers["validate"]

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("packet", type=Path)
    parser.add_argument("site", type=Path)
    parser.add_argument("--preview", type=Path)
    args = parser.parse_args()
    packet = json.loads(args.packet.read_bytes())
    page = (args.site / "index.html").read_text()
    validate(args.site, packet, page)
    print(
        len(packet["notes"]),
        "verified occurrences",
        sha256(args.packet.read_bytes()).hexdigest(),
    )
    if args.preview:
        if args.preview.resolve().is_relative_to(args.site.resolve()):
            raise ValueError("Use a separate directory")
        shutil.copytree(args.site, args.preview)
        html = args.preview / "index.html"
        import re

        page = re.sub(
            r'<script type="application/json" id="wordNotes">.*?</script>',
            "",
            page,
            flags=re.DOTALL,
        )
        html.write_text(helpers["attach"](args.site, page, packet))
