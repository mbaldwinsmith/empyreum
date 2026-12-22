"""Fetch original archives without replacing existing files. Refuse drift."""
import hashlib,json,urllib.request
from pathlib import Path
for name,pin in json.loads(Path('pins.json').read_text()).items():
 path=Path(name)
 try:
  if path.exists():data=path.read_bytes()
  else:
   with urllib.request.urlopen(pin['url'],timeout=60) as r:data=r.read(20000000)
  if hashlib.sha256(data).hexdigest()!=pin['sha256']:print(name,'snapshot changed or unavailable');continue
  if not path.exists():path.write_bytes(data)
  print(name,'OK')
 except OSError as exc:print(name,exc)
