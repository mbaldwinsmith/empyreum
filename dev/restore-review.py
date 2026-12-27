"""Recover the pinned pre-production inputs without executing the supplied file."""

import argparse
import hashlib
import json
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("file", type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
home = root / ".local/history"
home.mkdir(parents=True, exist_ok=True)
pin = json.loads((root / "web/src/supplement-pin.json").read_bytes())
raw = args.file.read_bytes()
marker = b'<script type="application/json" id="supplement">'
payload = raw.split(marker, 1)[-1].split(b"</script>", 1)[0]
if marker not in raw or hashlib.sha256(payload).hexdigest() != pin["sha256"]:
    raise ValueError("Wrong review file or revision")
uses = json.loads(payload)["calendar"]
for use in uses:
    for service in use["services"]:
        del service["passages"]
files = {
    "calendar.json": json.dumps(uses, ensure_ascii=False, indent=2).encode(),
    "supplement.json": payload,
}
for name, data in files.items():
    path = home / name
    if path.exists() and json.loads(path.read_bytes()) != json.loads(data):
        raise ValueError(f"Existing work differs at {name}")
for name, data in files.items():
    if not (home / name).exists():
        (home / name).write_bytes(data)
print("Verified local review", pin["sha256"])
