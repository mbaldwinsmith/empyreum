# Develop Empyreum

Run commands from the repository root. Install Python 3.12.16, uv 0.13.15 and Node 24.24.0 with npm. The version files and lockfiles define the development environment. Python needs SQLite with FTS5. Install a C compiler if uv needs to build the USFM grammar extension. On Linux with GCC available and Clang missing, set `CC=gcc` and `CXX=g++` before syncing.

```sh
uv sync --project pipeline --locked
npm ci --prefix web
npm run dev --prefix web
```

Open the local URL ending in `/empyreum/`. Run `npm run build --prefix web` followed by `npm run preview --prefix web` to serve the static build. Keep the development server local.

Run the Python tests with `uv run --project pipeline --locked pytest pipeline/tests`. Add `--offline` before `pytest` after installing the dependencies. Store private inputs and databases under `.local/`. Only the contents of `web/dist/` are candidates for a future release.

[Source records](sources/editions.json) identify the paired publisher archives under [dev/import-kit](dev/import-kit/README.md). Keep both original checksums, credit, rights and modification history when registering another edition. The [independent checks](tests/fixtures/readings.json) come from the [comparison and source links](README.md#5-how-to-keep-connections-trustworthy) and the archived editions. ZZQ is a synthetic book with a split verse. Fixtures stay outside the public build.

## One check for local changes and pull requests

Run `python3 check.py` from the repository root. It synchronises the locked Python environment, lints, runs the SQLite and fixture tests, reinstalls the locked web dependencies, checks the generated types, then runs TypeScript, Vitest and Vite. On Windows use `py -3.12 check.py`. The first installation requires package registry access.

The [public format](contracts/README.md) has one small synthetic [valid example](contracts/examples/valid.json) and one [invalid example](contracts/examples/invalid.json). Choose the valid file, check the two lines appear in sequence, then choose **Empyreum** at the top and open the invalid file. Check for a validation error and use **Resume reading** to confirm the original lines remain. The reader accepts one file up to 24 MiB. These examples and the source archives stay outside the Vite bundle.

To test drift in a disposable checkout, change a required field name in `contracts/catalogue.v1.json` and run the same check. The schema test must fail. Restore that file and run the check again.

## Acquire and inventory the English archives

Run from the repository root after setup. Local mode requires no internet connection.

```sh
uv run --directory pipeline --locked --offline python -m empyreum --local ../dev/import-kit
```

For an explicit publisher download replace `--local ../dev/import-kit` with `--download`. Choose exactly one input mode. Both verify every registered pair against [the register](sources/editions.json). Use `--register PATH` for an alternative register. Relative paths here start in `pipeline/`. Each source declares any front matter, auxiliary book codes and distinct textual forms.

The command stores verified bytes by digest under `.local/archives/`. In `.local/catalogue.sqlite`, snapshots preserve source metadata, version, adapter and pins. Repeat runs reuse the same snapshot and record a new acquisition. Changed bytes fail until the source and its notices have been reviewed and the register updated. Preserve previous snapshots. Bump the adapter version when changing inventory semantics.

The inventory records every archive member and counts verse markers by embedded book code in each format independently. Unknowns, duplicates, missing books or disagreements cause a non-zero exit. Inspect the report in SQLite with the following query.

```sql
SELECT source_id, snapshots.id, json_extract(report, '$.problems') AS problems
FROM snapshots JOIN inventories ON snapshots.id = inventories.snapshot_id;
```

Without `--ingest` the command stops at inventory. Neither mode publishes text or approves a reading.

## Import and check the private catalogue

Run from the repository root after setup. The full checks use all six pinned archives and the [proposed matches](sources/proposals.json). The normal CI suite uses temporary paired archives and includes a rebuild under a new edition ID without Daniel.

```sh
cd pipeline
uv run --locked --offline python -m empyreum --local ../dev/import-kit --ingest --proposals ../sources/proposals.json
uv run --locked --offline pytest -q -s verify_import.py
uv run --locked --offline python -m empyreum.search eng-webbe --at "2 Maccabees" 7 6
uv run --locked --offline python -m empyreum.search eng-webbe --at Deu 32 36
uv run --locked --offline python -m empyreum.search engDRA --phrase "Have mercy"
```

For an isolated rebuild, use a new directory with `--store PATH` on both commands that use Python modules and set `EMPYREUM_STORE` to that directory for pytest. Paths in this block are relative to `pipeline/`. Keep the database and archives private. The search command reads only the active revision of the requested edition. It returns all addresses matching an alias or up to 20 phrase hits, with notes and directed references. Follow the second Deuteronomy target back to the original note to check the inherited book name.

### How the import protects readings

1. Project each USFM book through the pinned grammar into USJ. On the parser copy only, close implicit footnote targets and project nested poetry word wrappers to their text. Record each adjustment. Retain the original bytes and word attributes in the archive.
2. Stream the independent USFX export by book. Compare ordered chapters, printed labels, whitespace-normalised wording and notes. Compare each note's kind, chapter, segment, character offset and text. Preserve the two printed origin labels even where they differ. The two formats come from one publisher and count as one evidence trail.
3. Commit each matching book separately. Keep note-only rows addressable. Quarantine unexplained empty rows, unknown markers and disagreements. Inspect the failed snapshot in `book_checks` and the original member in its pinned archive. Later books still run. Only switch the active edition after every expected book and its search index pass. Repeating a run reuses successful books in that snapshot and rechecks search after rebuilding references.
4. Resolve references within that snapshot after loading the final book. Keep the note and the printed target alongside direct, list and inherited candidates. Preserve missing, ambiguous, reversed and unparsed targets. The `reading_order` view follows the edition's book, chapter and verse sequence. Reverse lookup shows the same directed evidence. A link does not establish a quotation.
5. Apply an optional versioned set of proposals after successful imports. Each mapping must carry the exact active `snapshot` ID. Missing or stale pins reject the entire proposal set. The set replaces proposals for the editions in the current register in one transaction. Omitting the flag leaves existing proposals alone. An explicit `{"version":1,"mappings":[]}` removes those proposals while keeping local readings. Passage IDs and edition labels are independent.

### Updates and full rebuilds

Run `uv run --locked --offline python benchmark.py` from `pipeline/` on Linux or macOS after syncing dependencies. The command uses the six registered archives with no network access, a disposable store and two fresh processes. It runs the full import checks after each pass and checks the approved English wording, identifiers and credits against the alpha pins. Timings cover the import command. Peak memory is the importer’s process high-water mark. Index size counts SQLite pages used by full-text search, name lookup and neighbours.

| Local run | Seconds | Peak MiB | Index bytes | Books | Addresses | Indexed texts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Clean | 64.68 | 207.95 | 41,009,152 | 206 | 102,485 | 102,455 |
| Same inputs | 4.45 | 231.42 | 41,009,152 | 206 | 102,485 | 102,455 |

These measurements are illustrative. Both passes checked 412 first and last readable segments, retained 30 note-only addresses and found no quarantined books. Editorial coverage remains nine proposed mappings, zero human approvals. The note exceptions below remain open.

On an edition change, compare both the original USFM member and the serialised USFX book. Reuse requires the same edition, adapter, paired fingerprint and reconciled count. Older stores without a fingerprint reparse on a new snapshot. Preserve IDs on copied books. Rebuild references and search for the incoming snapshot in a transaction before switching the active pointer. A repeated run verifies the existing full-text index. An inactive snapshot retains evidence and wording but contributes no search hits. Links stay bound to their exact snapshot.

`tests/test_updates.py` compares a changed book, a deleted verse and a removed book against a fresh build of the same inputs. It checks incoming links, search, reused IDs and reactivation. Compare addresses, text and links across independent builds because private imports mint opaque IDs.

### Private review

From `pipeline/`, point the following commands at an existing private catalogue. Keep the database, output, shell history and backups private. Use the source code and native book code from that catalogue.

```sh
uv run --locked --offline python -m empyreum.review --store ../.local changes
uv run --locked --offline python -m empyreum.review --store ../.local list
uv run --locked --offline python -m empyreum.review --store ../.local show 1
```

- `changes` lists comparisons ending at active snapshots. Look for previous and current wording addresses, affected books, references and proposed alignments. `list` shows each latest claim. Check `current_sources` before relying on a historical decision. `show REV` includes both versions, adjacent source lines, credits, decision reasons and withdrawals.
- `propose` requires `--origin SOURCE/BOOK/CHAPTER/VERSE`, `--target SOURCE/BOOK/CHAPTER/VERSE`, `--verb`, `--wording`, `--basis` and `--author`. See `propose --help` for verbs. Both endpoints currently require Scripture with running text. The proposal ledger remains separate from passage alignments.
- `revise REV` accepts the same fields. Re-enter changed endpoints explicitly. A change to wording, evidence, attribution or source creates a pending revision and retains the previous one.
- Only an authorised human editor may use `approve`, `defer`, `decline` or `withdraw` followed by the revision number, `--editor` and `--reason`. The local tool records identity on trust. It has no authentication or publication path. A superseded approval may still be withdrawn.

### Original-language sources

The [register](sources/languages.json) and [release manifest](sources/alpha/words.json) separate text, analysis, credit and adaptation terms. Run `uv run --locked --offline python -m empyreum.words --store ../.local/native --fetch` from `pipeline/` to acquire missing archives and build a private SQLite catalogue and preview. The first run needs the network for the archives. Omit `--fetch` to require a completely local rebuild. The five downloads are checked using a digest over ordered member names and contents. A changed archive stops the run. Keep every input and the database outside the site.

| Witness | Books | Address runs | Indexed words |
| --- | ---: | ---: | ---: |
| Open Scriptures Hebrew Bible | 39 | 23,213 | 306,785 |
| Swete Septuagint | 55 | 29,363 | 587,935 |
| SBL Greek NT and MorphGNT | 27 | 7,927 | 137,554 |
| Clementine Vulgate | 73 | 35,817 | 611,765 |

- The Hebrew adapter keeps word IDs, slash-separated forms, attached parts, punctuation and labelled variants. The lemma index supports complete entries and individual codes. A form may carry multiple analyses. Searching a lemma cannot establish a translation or sense.
- Swete has separate textual witnesses and repeated non-contiguous labels. Keep each run in file order and distinguish repeated labels. Punctuation-only rows have no word posting.
- Use Faithlife XML as the displayed Greek NT. Check every corresponding MorphGNT form in the same native verse and order before adding its analysis. Canonically equivalent spellings, modifier apostrophes and two capitalisation differences matched. No positional repair is made for missing words. These pins have no John 7:53–8:11 rows.
- Decode both compressed SWORD testaments in native book and chapter order. Count verse slots from each chapter header. Retain eight internal gaps. Exclude importer metadata, editorial titles and unused trailing module space. These are the books present in this module.
- Rebuild into a new temporary store. Check coverage and the full manifest digest before publishing. An alignment contains ordered occurrence IDs on each side, a verb and evidence. Changing the tokenisation version or archive invalidates these IDs. A reverse lookup follows the original direction. A disputed, absent or unrecorded pair provides no public link.

The [research procedure and JSON templates](dev/research.md) cover source registration, blind reading, comparison, critique, revision and handoff. The example is synthetic. An editor still needs to resolve any real attribution dispute.


### Finding passages

Use [edition-specific shortcuts](web/src/passages.json) for titles and aliases. Each shortcut requires a source snapshot, native book code and printed address. A title helps navigate the text and makes no claim about liturgical use. Verify both endpoints in each new snapshot. Check a shared title such as Our Father, confirm the reader offers both passages and try a multi-chapter range. Open each chapter separately to bookmark its selected verses. The [link format](contracts/README.md) preserves the two endpoints within a chapter.

### Baseline for the registered English editions

| Edition | Books | Chapters | Records | With running text | Note-only | Notes in Scripture books |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Douay–Rheims | 73 | 1,334 | 35,811 | 35,811 | 0 | 0 |
| Brenton | 52 | 1,104 | 28,616 | 28,615 | 1 | 2,746 |
| WEB British | 81 | 1,402 | 38,058 | 38,029 | 29 | 2,318 |
| **Total** | **206** | **3,840** | **102,485** | **102,455** | **30** | **5,064** |

Counts include each edition separately. Five additional notes from front matter and auxiliary material are stored in `auxiliary_notes`. All 206 books reconciled. The full checks compare stored counts with both inventories, compare every indexed ID and body with its source row, check reference and phrase hits at the first and last readable segment of every book, and exercise the independent readings, nine proposed invocations and both directions of the 2 Maccabees note.

WEB British yielded 574 located targets. Two have no originating verse. The remaining 572 give 796 directed verse pairs after expanding ranges. Brenton has 287 printed citation strings without structured targets and 42 discrepancies in printed note origins. These remain available for review. No editorial decision is inferred from import or search coverage.

Inspect per-book results in `.local/catalogue.sqlite`. The first query includes failed and historical attempts so an older active edition cannot hide a failure.

```sql
SELECT s.source_id, c.snapshot_id, c.book, c.chapters, c.expected, c.stored,
       c.expected - c.stored AS missing, c.empty_count, c.note_count,
       c.error, c.diagnostics
FROM book_checks c JOIN snapshots s ON s.id = c.snapshot_id
ORDER BY s.created_at, c.book;

SELECT a.source_id, l.method, l.state, count(*) AS candidates
FROM note_links l JOIN active_snapshots a USING (snapshot_id)
GROUP BY a.source_id, l.method, l.state;
```

## Private reading copies

After the full import, run the following from the repository root. The optional proposals file is unnecessary. If using a different store, pass the same `--store` to both Python commands.

```sh
npm run build --prefix web
uv run --locked --offline --directory pipeline python -m empyreum.bundle
uv run --locked --offline --directory pipeline python -m empyreum.portable
```

- Open `.local/Empyreum-Readings.json` through **Open a bundle**. This works with the current preview or the local reader. Existing v1 catalogues still work.
- Open `.local/Empyreum-Reader.html` directly in a browser for an offline copy containing both editions. The file includes the reader build at the time of packaging. Rebuild it after changing the code or the readings.
- Keep both files private. Neither belongs in Git or the Pages upload. The public site has a separate checked build. No decisions, proposed matches, commentary or general footnote collection enter these files. A note-only address displays its publisher’s note separately and is excluded from phrase results.

The [reading profiles](sources/reading-editions.json) choose the two reading editions. The two-edition bundle excludes the comparison edition. Each profile supplies its title, attribution details, language, direction and any extra aliases. The exporter checks the active revision against the registered pins, inventory, index and stored counts. It takes names from the verified USFM table of contents and orders chapters by stored sequence. `verify_import.py` compares every exported address, label, ID and reading against the database.

For a browser check, switch from Douay–Rheims Daniel 3:58 to Brenton and find Daniel 3:59. Switch back and verify the original place. Also try Brenton Genesis 31:50a and Proverbs 30:1, a chapter boundary, a phrase with multiple results, the source panel and an invalid replacement. Test a narrow window and 200% text. The session keeps one previous location and the most recent selection per edition. Reloading resets the session. A passage link or the last saved place can restore the current selection after reopening the file. Search scans one edition on submission, with literal case-insensitive phrase matching inside individual verses. It does not yet resolve ranges or liturgical titles.

## Private study copies

After making the reading copies above, run these additional commands from the root. The [comparison profile](sources/comparison.json) adds WEB British with Deuterocanon to the two reading editions. Keep both outputs under the private store, outside Git and Pages.

```sh
uv run --locked --offline --directory pipeline python -m empyreum.study
uv run --locked --offline --directory pipeline python -m empyreum.portable --study
```

Open `.local/Empyreum-Study.html` directly for offline reading, or select `.local/Empyreum-Study.json` in the preview. Choose WEB British, find 2 Maccabees 7:6 and open **References**. Expand the note to inspect the evidence for Deuteronomy 32:36. Follow the verse and find the referring note there. A dot beside a verse number marks available evidence. Switch to Brenton Proverbs 22:8a to inspect a discrepancy between the two source files. The publisher notes remain candidates for review. Two WEB targets without a verse anchor stay in the database. The present Douay–Rheims import supplies no cross-references.

**Copy link** always points to the Pages reader. Only the versioned edition, snapshot, selection kind and segment travel in the fragment. Published addresses open automatically. Other addresses require a matching file. Browser history may retain addresses. Search terms, file paths, bookmarks and text are excluded from copied links. External edition links open eBible.org on request.

IndexedDB stores bookmark keys, one last place and a text size preference for this browser origin. Opening the file offline may use a separate store or session-only state. No readings are stored in IndexedDB. **Bookmarks → Clear local data** clears these records across editions. It leaves your files, address bar and browser history intact. A new navigation saves a new last place.

For a repeatable check, install Python Playwright and its Chromium browser in a separate test environment. Start `npm run preview --prefix web -- --host 127.0.0.1 --strictPort --port 4392` after building the reader shell with no public editions. In another terminal run `python3 dev/check-study.py` from the root. Supply `--store` for a non-default directory containing both JSON bundles and the study HTML, or `--chromium` for an existing browser executable. The script uses isolated contexts, including a version 1 bookmark store to exercise migration.

## Development preview on GitHub Pages

The [Pages workflow](.github/workflows/preview.yml) builds the [Scripture alpha](https://mbaldwinsmith.github.io/empyreum/) from the [authorised batches](sources/alpha/README.md). On changes to the listed paths on main, the workflow rebuilds the English texts, checks the pinned parallel and publisher references, fetches verified language sources and publishes the combined site. Obtain explicit approval before expanding the published material or changing a release pin. Private editorial records stay outside the build. The deploy job receives the verified static site only. Pull requests do not publish.

To reproduce from the repository root, use a fresh store. Run private packaging and the private browser checks before adding public files to the shell. A new web build resets the output directory.

```sh
python3 check.py
cd pipeline
uv run --locked --offline python -m empyreum --local ../dev/import-kit --store ../.local/alpha --ingest
uv run --locked --offline python -m empyreum.alpha --store ../.local/alpha --fetch
uv run --locked --offline python -m empyreum.words --store ../.local/native --fetch --publish
uv run --locked --offline pytest -q -s verify_alpha.py
```

Serve the packaged build with the preview command above. Run `python3 dev/check-network.py`, `python3 dev/check-alpha.py`, `python3 dev/check-constellation.py`, `python3 dev/check-words.py` and `python3 dev/check-discovery.py` (requires `pdftotext`) from the root to exercise public links, bookmarks, failed downloads, local phrase search and standalone offline editions. Use the same Playwright setup as the private study check. On Pages, open each edition, try a copied link in a fresh tab and check the attribution. Revert the affected main-branch changes and verify the replacement deployment to roll back. A failed build leaves the previous Pages deployment in place.

### Six-view acceptance checks (I09 and I10)

Run from the project root against a packaged preview containing the approved indexes and payloads. Set `CHROMIUM` to an installed Chromium executable if necessary. Replace the base URL with the preview address, keeping the project prefix and trailing slash.

```sh
python3 web/tests/cross_views.py http://localhost:4173/empyreum/
python3 web/tests/reading_journeys.py http://localhost:4173/empyreum/
python3 web/tests/shared_views.py http://localhost:4173/empyreum/
```

The first two runs compare WebGL and its fallback. The third disables all canvas contexts as a separate check and reopens links in clean browser contexts. Verify that a range remains intact, an unsupported date has no service, the same writing and paragraph reopen after changing layout, and a prayer trail stays private. Browser viewport checks do not satisfy the physical measurements in K01.

A published reading uses the revision and segment IDs in `#v1/`. Map links add `map=1`, layout, scale and applicable menu choices. For a shared example, `#t1/` carries the checked steps and switches, and `returnTo` can identify a published starting passage. History links use `reception` and a pinned `writing` address. `fromService` is accepted only for a reading listed in that service. Lectio uses `quiet=1`. Keep ordinary selections in the fragment and never copy local notes, trails or search fields into generated journey links. Query parameters can be visible to the host. Camera movements are local. [Galaxy regions](web/src/galaxy-regions.v1.json) list display name, colour, book codes and two layout seeds. The final entry catches unassigned books. No authorship or canon claim follows from proximity.

### Published reader and downloads

The landing page contains credits and file hashes. Selecting an edition fetches its address index and the requested chapter. Phrase search loads one verified edition at a time into an inline MiniSearch worker. Only the latest partition stays indexed. Searching several editions may reload earlier files from the HTTP cache or network. Changing the sky query cancels pending work. Book titles and references use the address index. Offline files keep their self-contained reader search. The host can see requests for editions, books, chapters and numbered index partitions. A partition may narrow the set of possible search terms. Search terms and bookmark keys are never sent. Each offline HTML contains one complete approved text and the reader, with no network dependency. Public file layout and verification are described in [contracts](contracts/README.md#scripture-alpha).

## Source cross-references

The [OpenBible network](sources/alpha/network.json) uses the archived ZIP and a pinned STEP numbering file fetched during packaging. Omit the alpha command’s `--fetch` when the private store already has `TVTMS.txt`. The build regenerates its private concordance, checks the three text revisions and refuses a changed network digest. The [format](contracts/README.md#source-network-v3) records direction, range and line identity. The staged test independently checks both copies against the ZIP, reconciles every pair count and visits every navigable member in the released address indexes.

On the opening sky select Genesis, switch from **All books** to chapters and inspect Job 26. Then choose the verse scale and **Outgoing**. Page to John 1:2, open the Genesis 1:1 reference and read John 1:1–3. Select John 1:2 with **Incoming** to trace the same source line back. A book connection can include uncertain locations. **Matching addresses** isolates rows that can open in this edition. **Publisher only** keeps publisher evidence available separately. WEB British notes from the wider canon are also grouped at book and chapter scale. See the [second-pass audit](dev/README.md#second-pass-checks) before updating this projection.

The book summary is part of the page. Evidence and finer scales fetch one checked file for the focused book. A host may infer that book from its filename. The client retains at most three such files in memory. Stale loads are cancelled. Rebuild the known good commit to roll back the HTML and all corresponding files together.

## Constellation and responsive reading

The online shell carries the ordered code and name of each approved book. The build compares these pairs with the edition index. Opening the sky does not request any chapter text. The reader, keyboard selector and 3D renderer use the same edition-specific places. Dust is decorative. Only source links create lines. The standalone HTML copies omit the renderer request.

Vite loads Three.js in a separate chunk with its licence. The upload check recognises only the linked assets and this dynamic import. The renderer draws on demand, caps pixel density at two and keeps controls on the canvas. When WebGL is disabled, a software rasteriser draws the same Three.js scene and perspective camera with less decorative dust. If the module fails to load, no drawing context exists or a graphics context is lost, the same selector remains available. Reload to retry 3D.

The reader fills viewports narrower than 700 CSS pixels and short landscape screens up to 960 by 496 at the default text size. Wider layouts give the reader its own scroll area on the right. The Playwright constellation check uses software WebGL in isolated Chromium sessions to exercise touch, keyboard, rotation, resizing, deep links and context loss. Also check a physical phone and tablet for gesture comfort.


The discovery browser check exercises range searches, cancelled requests, partial results, a picked reference and its matching list entry, Lectio focus restoration and multi-page print output. The camera cache retains up to 24 star inventories per tab. The trail contains only explicit choices, stays in memory and resets when opening a different library. Use the [private research instructions](dev/README.md#private-candidate-indexes) to reproduce the independent candidate store. It has no public export.

### Accessibility regression

After the local alpha is packaged and served on port 4392, run `python3 dev/check-access.py` with the same optional Chromium argument. The test injects the development-only axe-core dependency into the local page. It checks the sky, search, Daniel 3:58, the references dialogue and Lectio after following the angels into Brenton 3:59. It also interrupts an index request and retries. The keyboard route checks visible focus and the skip link. The phone route checks the activated controls at 320 CSS pixels. These automated checks do not replace screen-reader and device testing.

The initial mouse audit found the sticky toolbar obscuring a verse target. The phone route found a 38-pixel Find button. Keyboard navigation through long chapters required traversing many verse buttons to return to the toolbar. The revised layout confines scrolling to the reading area, reserves at least 44 pixels for the main touch controls and offers a focus-visible link from the selected verse. The reduced-motion journey returns to the same reference without a camera flight. Rerun the same paths whenever the reader layout changes.

## Cross-edition comparison and corrections

After staging the full alpha on port 4392, run `python3 dev/check-compare.py`, `python3 dev/check-alignments.py` and `python3 dev/check-thread.py` with the optional `--chromium /path/to/chromium` argument. Run from the repository root. The alignment check compares every displayed group in both directions with the packaged chapter text and tests recovery after a failed index download. The comparison suite intercepts external HTTPS requests and inspects the draft GitHub issue locally. Do not test by filing a public issue. The fixture and staged tests check exact labels, missing targets, group boundaries, manual mode, profile availability, source links, keyboard focus, preview privacy and accessibility.

From the repository root run the private numbering trial after importing the three English editions. Include `--fetch` the first time to retrieve the checksum-pinned STEP file. Remove it for an offline repeat.

```sh
(cd pipeline && uv run --locked --offline python -m empyreum.trial --store ../.local/full --fetch) > .local/numbering-review.json
```

See the [trial scope and exceptions](dev/README.md#reading-guide-and-numbering-trial). The build never reads the private report or downloads STEP. To revise the guide, update the ordered source profiles and divisions alongside the accepted projection. The full test suite checks equality with the source records. Keep the sparse Pages build self-contained in `sources/alpha`. Reconcile against the issued readings and record clearance for every changed item before updating the guide release digest.

Check the [cross-book and figure journeys](dev/README.md#constellation-checks) with `python3 dev/check-layers.py` and the [Empyrean journeys](dev/README.md#empyrean-checks) with `python3 dev/check-empyrean.py` at the same packaged preview URL. The new [layer format](contracts/README.md#constellation-layers-v1) is compiled only after the original guide passes its release gate.
