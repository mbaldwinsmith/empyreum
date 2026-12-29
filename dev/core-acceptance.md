# Core journey checks · 29 December 2026

All 74 checks across the six requested areas passed, including E09 and E10. Publication of this anonymised report and deployment of core-acceptance to main were authorised on 29 December 2026.

## Evidence and limits

The baseline was the complete [Pages build](https://github.com/mbaldwinsmith/empyreum/actions/runs/52514671238) from main at 49bc9d39. The local candidate used the same published data and the rebuilt JavaScript and CSS with updated asset paths. Both passed all 16 package checks. The web suite passed 106 tests and type checking. The pipeline passed 81 tests. Chromium ran in Linux with emulated viewport widths. Automated print checks used PDFs. The separate reader report below covers a physical phone.

| Check | What passed |
| --- | --- |
| C10 | Two exports of the approved English collections produced 3,860 identical files each. The search indexes matched all 102,455 approved text IDs and their text. In a disposable copy, withholding M3 removed its ID, revision, claim and dependent offline pack. The private marker stayed out of every output. A changed input archive was refused. The pipeline suite also exercises incremental updates and revision expiry. |
| D09 | Searches reached a Psalm, John 3:16, 2 Maccabees 7:6 and Genesis 36:2 without publisher links. Hebrew, Greek and Latin searches ran at 320, 375 and 1,200 px. The first λόγος in John 1:1 led to Verbum and returned to the same occurrence URL. The next occurrence did not offer that link. Daniel 3:58 in Douay led to Brenton 3:59 and the WEB British comparison at 3:60. |
| D10 | At 390 and 1,200 px with WebGL disabled, a title search led through the edition comparison to Roman Sunday Lauds and Byzantine Matins, Ode VIII. The popup test checked the source destination with external requests intercepted. The Vatican and OCA pages were separately reachable. Quiet reading opened the same verses in a fresh browser context. PDF extraction confirmed the parallel references in the original release. |
| E08 | Two disposable catalogues used the same browser assets. The first included Daniel and the Word trail. The second omitted both forms of Daniel and introduced Exodus and the manna trail. Both passed the book picker, map, trail, local passage search, evidence, print and fresh-link checks. The baseline PDFs included edition credit. The candidate also printed the connection titles. The local projections use the original segment IDs and omit unrelated optional indexes. Never distribute them. |
| F10 | Fresh paired-source inventories reported zero problems and zero quarantined segments. Both editions navigated from Genesis 50 to Exodus 1 and back. The reader distinguished Esther and Esther (Greek), Psalms 151 and Psalm 151, and preserved the two headings before Douay 50:3 ↔ WEB 51:1. |
| G08–09 | Two distinct St James results, no merged identity, competing Emmaus locations, and Maccabees ↔ Deuteronomy routes passed. All 49 figures and 809 references were checked at 393 and 1,366 px, including filtered list and rendered star counts. Every reviewed supplement revision was separately withdrawn in tests and checked for surviving reciprocal references. The M3 export check covers the searchable public output. |
| H10 | At 320 and 1,200 px, all 37 coded connections returned from their passages. Both guided trails passed in both directions across 12 cards. Each step showed its evidence role and generated a local challenge with the exact record and revision. The John chapter suite checked the approved paragraph text in all 21 chapters at both widths. |
| H17 | All 1,897 distinct reading entries were enumerated across 75 groups, with and without WebGL at 320 and 1,200 px. Opening-address filtering, a withheld link, reading a sample and returning focus to the selected entry passed. Editorial review of the full corpus was outside this check. |

### Inventory

| Edition | Books | Chapters | Verse markers | Searchable texts |
| --- | ---: | ---: | ---: | ---: |
| Douay–Rheims | 73 | 1,334 | 35,811 | 35,811 |
| Brenton | 52 | 1,104 | 28,616 | 28,615 |
| WEB British | 81 | 1,402 | 38,058 | 38,029 |

The Brenton marker at Proverbs 30:1 and 29 WEB British addresses have no running verse text. The search check excludes these gaps and publisher notes. A searchable text can have no approved links.

### Candidate changes and E10 observations

The original release required a reader starting in Douay or Brenton to switch to WEB British to see the offices. It also hid titles rendered as buttons in print. The candidate exposes liturgical links through explicitly aligned invocations and identifies the comparison edition. It prints the connection title and citation while keeping the interactive controls on screen. No new readings or alignments were approved or introduced.

On one local run with WebGL disabled, navigation through the first visible reading took 1,277 ms at 390 px and 1,338 ms at 1,200 px. Finding the Benedicite then took 380 and 386 ms respectively. These single observations include automation and local server overhead. They cannot establish device or network performance budgets. The same controls also took the reader from 2 Maccabees 7:6 through the compassion connection to Deuteronomy 32:36. Both journeys printed the reviewed title and reopened the same text in fresh contexts.

### E09 and E10 · Reader report and acceptance

On 29 December 2026, one reader using the live site on a Pixel 8 reported finding the Benedicite through the liturgy dropdown without guidance. They identified Daniel (Greek) 3:58–60 as the passage linked to both Roman and Anglican use. They reported no difficulty discovering the connection or navigating back. No blocker required a retest.

The reader described Cosmos loading and updates as nearly instantaneous. This was a personal observation. K01 still requires timed measurements.

E10 passed on the strength of that report and the full collection, Daniel, Maccabees, fallback and performance checks above. The reader tried the deployed site. The updated worship links and printed citations were tested separately in the candidate build.

## Repeat locally

Use the pinned Node and Python versions, uv, Playwright for Python, Chromium and pdftotext. Start at the repository root. The full build needs access to the approved upstream archives. Run the collection test against the clean shell before adding release data. The following commands mirror the [build workflow](../.github/workflows/preview.yml) without publishing.

```sh
work=$(mktemp -d)
(cd web && npm ci --no-fund --no-audit && npm run typecheck && npm test && npm run build)
(
  set -e
  cd pipeline
  uv sync --locked
  uv run --locked --offline pytest -q
  uv run --locked --offline python -m empyreum --local ../dev/import-kit --store "$work/alpha" --ingest
  uv run --locked --offline python check_collections.py --store "$work/alpha"
  uv run --locked --offline python -m empyreum.alpha --store "$work/alpha" --fetch
  uv run --locked --offline python -m empyreum.words --store "$work/native" --fetch --publish
  uv run --locked --offline pytest -q verify_alpha.py
)
mkdir "$work/site"
ln -s "$PWD/web/dist" "$work/site/empyreum"
python -m http.server 4392 --bind 127.0.0.1 --directory "$work/site"
```

In another terminal at the root, set CHROMIUM to a browser executable if needed. The reader and catalogue tests below assert the additional candidate behaviour and will fail on the older build.

```sh
url=http://127.0.0.1:4392/empyreum/
python dev/check-words.py --words-only
python web/tests/core_reader.py "$url"
python web/tests/catalogue_swap.py web/dist
python web/tests/figure_sky.py "$url"
python web/tests/reviewed_routes.py "$url"
python web/tests/reading_journeys.py "$url"
for width in 320 1200; do python web/tests/john_chapters.py "$url" "$width"; done
```
