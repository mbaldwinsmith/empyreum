# Reader and Living Catena

The reading toolbar shows Lectio, Catena and References. On phones More contains the secondary tools. Aa controls type and colour. Only the appearance choices are stored under empyreum.appearance.v1.

The Catena counts matching approved records once apiece across a selected range. It checks the edition and snapshot before showing reviewed links. It does not infer quotations. Printed references and shared wording keep their original caveats and separate controls. Selecting a source retrieves the verified unit through the same loader as History. A multi-file unit offers its labelled transcription files. Opening a writing in another tab leaves the original selection in place.

## Test a staged build

Run npm run typecheck, npm test and npm run build from web. Stage the approved release with its usual Pages pipeline. Serve that build on localhost under /empyreum/. Use the Playwright environment from web/tests/reading_journeys.py and run the following from the repository root.

```sh
PYTHONPATH=web/tests python - <<'PY'
import os
from playwright.sync_api import sync_playwright
import catena
with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM")) as browser:
        for width in (320, 1200):
            page = browser.new_page(viewport={"width": width, "height": 800})
            catena.check(page, "http://localhost:4173/empyreum/")
            page.close()
PY
```

Check that altered paragraphs are withheld, a temporarily missing Voices directory is retried on reopening, and Brenton and Douay–Rheims do not inherit WEB British readings by verse number. Check keyboard access at large text sizes and on a physical phone. Repeat the existing constellation and reading journey checks. No new publication or attribution decision is encoded in this change.
