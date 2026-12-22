# Empyreum research kit

Read **Empyreum-Import-Study.md** for the findings, source credits, reuse terms and limitations. This is a development experiment. No records here carry editorial approval. Keep local candidate files and intermediate indexes out of public builds.

## Reproduce the core audit offline

Extract the kit into a new directory. Leave the seven source ZIPs intact. Use Python 3.12 with assertions enabled. Run from the extracted directory.

```sh
python3 verify.py
```

This rebuilds the inventory and private graph from the snapshots in a temporary directory, exercises reference resolution and checks the results against results.json and links.json. Compression totals may vary with zlib versions. The scripts expect the pinned inputs only. The archives are unchanged eBible USFM and USFX downloads plus OpenBible.info references. Their filenames are shortened locally. pins.json records the original download addresses and SHA-256 checksums. The optional STEP files were inspected separately. Run fetch.py if needed to retrieve those pinned revisions. Changing editions requires a fresh inventory and review.

## Inspect the local data and repeat the optional measurements

```sh
python3 audit.py
python3 links.py
npm ci
node --expose-gc search.mjs
python3 -m pip install playwright==1.62.0
python3 -m playwright install chromium
python3 browser.py
```

Use a Python virtual environment. The audit creates local JSON for the later commands. The search experiment used Node 24.24.0 and MiniSearch 7.2.0. The browser test serves only the test page, worker, search library and generated indexes on loopback. To use an installed Chromium binary set CHROMIUM to its absolute path. The recorded run used headless Chromium 158.0.8127.0. Browser and Node timings naturally vary. Compare hit counts before comparing speed. For the grammar comparison install usfm-grammar 3.3.0 and tree-sitter-usfm3 3.3.0 in the virtual environment. A C compiler may be needed. Run the following command.

```sh
python3 grammar.py engDRA eng-Brenton eng-webbe
```

Each .grammar file has one JSON array per USFM file with filename, source verse count, status, result or diagnostic count, first diagnostic excerpt and elapsed seconds. The grammar test compares verse labels in reading order. It does not validate every wording difference.

## Reproduce the four language samples

The language scripts use just Python’s standard library. The separate language inputs are referenced by checksum and fetched on request. They are not republished here. Run in the langs subdirectory.

```sh
cd langs
python3 fetch.py
python3 words.py
```

Check the four OK messages. If a publisher replaces a download, fetch.py leaves the changed file out. Obtain the pinned snapshot or review the new version before changing any checksum. The Greek and Hebrew samples use pinned Git revisions. Latin uses a pinned CrossWire archive checksum. See words.json for the reference output. The Latin probe covers three verses only. The John alignment is a test fixture. No production mappings are supplied.

## What to keep separate

The verse and graph prototypes work in the source reference systems. The OpenBible code measures candidate graph density and tests range indexing. It does not attach those rows to the Catholic or Orthodox editions. The language tests are intentionally small. Complete language ingestion, full fidelity, human verification, mobile memory and offline eviction tests are future acceptance checks.
