"""Project only the two decisions made on 27 December 2026."""
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
raw = (root / ".local/history/supplement.json").read_bytes()
expected = "c13d353e18b9b9031abf3ef034ef2dea8aee9e9b9172c2b0e3df119c86405b24"
if hashlib.sha256(raw).hexdigest() != expected:
    raise ValueError("Both decisions apply only to the reviewed file")
data = json.loads(raw)
for use in data["calendar"]:
    for service in use["services"]:
        del service["readings"]
for item in data["texts"]:
    del item["scores"]
payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
(root / "sources/alpha/early.json").write_bytes(payload)
(root / "web/src/early-pin.json").write_text(
    json.dumps({"sha256": hashlib.sha256(payload).hexdigest()}) + "\n"
)
