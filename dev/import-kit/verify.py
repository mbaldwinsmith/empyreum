from pathlib import Path
import json,subprocess,sys,tempfile,shutil
root=Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as folder:
 for f in [*root.glob('*.zip'),root/'audit.py',root/'links.py',root/'pins.json']:
  shutil.copy(f,folder)
 subprocess.run([sys.executable,'audit.py'],cwd=folder,check=True)
 b=subprocess.check_output([sys.executable,'links.py'],cwd=folder)
 assert json.loads(b)==json.loads((root/'links.json').read_text())
 assert json.loads((Path(folder)/'results.json').read_text())==json.loads((root/'results.json').read_text())
 print('Inventory, link checks and compressed sizes reproduced.')
