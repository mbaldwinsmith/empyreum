# Empyreum development archive

Start with the [import study](import-kit/Empyreum-Import-Study.md). It records what we measured on 22 December 2026, where the source formats differ and what still needs testing on phones.

## Pick up the work

| To do this | Open |
| --- | --- |
| Check the current plan, task ownership and review rules | [Project overview](../README.md) · [Tasks and handoff](../TASKS.md#handoff-log) · [Agent instructions](../AGENTS.md) |
| Reproduce the English Scripture and cross-reference checks | [Import kit](import-kit/README.md) · [Pinned sources](import-kit/pins.json) · [Results](import-kit/results.json) |
| Inspect Greek, Hebrew and Latin word searches | [Sample code](import-kit/langs/words.py) · [Source versions](import-kit/langs/pins.json) · [Results](import-kit/langs/words.json) |
| Compare search performance by book and edition | [Node results](import-kit/search.json) · [Browser results](import-kit/browser.json) |
| Rebuild the earlier Daniel 3 example | [Biblical data pilot](biblical-data-pilot/README.md) · [Source register](biblical-data-pilot/sources.csv) |

After cloning the repository, run these checks from its root with Python 3.12. Both work offline using the standard library. On Windows, use `py -3.12` in place of `python3`.

```sh
python3 dev/import-kit/verify.py
python3 dev/biblical-data-pilot/pilot.py
```

The first command checks the seven archived downloads and rebuilds the English inventory and reference indexes in a temporary directory. The second creates the pilot database and spreadsheet under `dev/biblical-data-pilot/output/`. The earlier pilot leaves two references unresolved. The later import kit resolves both against complete English archives.

The [kit instructions](import-kit/README.md) explain how to fetch the optional language samples, verify their checksums and repeat the browser benchmarks. The original archives in the import kit retain their publisher notices. See the [source credits](import-kit/Empyreum-Import-Study.md#5-implementation-order-and-credits) before reusing data.

## For a new chat

> Open the Empyreum repository and read AGENTS.md, TASKS.md and dev/README.md. Check the current handoff and use the experiments as evidence when choosing the next ready task. Keep Daniel 3 as a regression case. Preserve language support and whole-edition coverage from the first build.

Keep experiments outside the published PWA. A successful probe does not approve an editorial connection or complete a production task. Store future studies with their source versions, reproduction steps and measured results. Keep credentials, private reviews, working databases and unlicensed inputs out of Git.

## Private candidate indexes

Run from the repository root after setting up the pipeline. Put the exact pinned TIPNR.txt in the private store beforehand or add `--fetch` for the first run. The OpenBible archive is already in the import kit.

```sh
cd pipeline
uv run --locked --offline python -m empyreum.discovery --store ../.local/discovery --fetch
uv run --locked --offline pytest -q tests/test_discovery.py
```

[Source pins and credits](../sources/discovery.json) include expected counts. A changed hash or a coverage mismatch fails before replacement of the previous SQLite file. Keep the database and raw STEP file private. Neither is part of the Pages build.

- The `candidate` table has 344,799 directed rows including 88,150 ranges. The source line, native endpoints, printed target and votes survive. Accepted here means syntactically parsed. No edition match, quotation or editorial decision follows. Inspect `issue` for format failures. Use G05 for edition reconciliation.
- The `entity` table retains 4,248 source identities including 11 marked excluded. Keep those excluded from suggestions. Look up the canonical `entity.name` and alternate `form.alias` independently. Join `form.entity` to the full native ID, then `occurrence.line` to `form.line`. The 5,590 forms have 35,279 occurrence entries. Four “etc” entries have null addresses. Never expand them by guessing. Keep mixed categories and LXX prefixes. A name or Strong’s number alone cannot merge identities.
- Keep the `provenance` records with any derived data. See the [patristic bibliography](../sources/patristics.json) for citation locators. BiblIndex is a discovery aid. Verify against the cited translation independently. Private evidence, readings and human decisions belong outside Git.

### Edition matching and private research

Run from `pipeline/` with a complete private English catalogue. These examples assume the catalogue and the private discovery inputs live in `../.local/discovery`. A separate catalogue path works for the concordance. Use the catalogue store for the queue. Never replace an existing ledger with a fresh copy.

```sh
uv run --locked --offline python -m empyreum.concordance --catalogue ../.local/discovery --store ../.local/discovery --fetch
uv run --locked --offline python -m empyreum.book_run --store ../.local/discovery --source eng-webbe --book 2MA
uv run --locked --offline pytest -q verify_concordance.py
```

The first command needs the pinned TVTMS.txt. Omit `--fetch` when it is present. The [numbering register](../sources/numbering.json) contains source credit, versions, expected inventories and OSIS to USFM book codes. Data created by [STEPBible.org](https://STEPBible.github.io/STEPBible-Data) based on work at Tyndale House Cambridge ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Cross-references from [OpenBible.info](https://www.openbible.info/labs/cross-references/). Keep the credits from `provenance` with all derivatives.

The concordance checks active snapshots and indexes private candidates. It uses chapters mentioned on either side of the 22,874 expanded STEP rules as a reason to **withhold** a proposed join, even where a conditional rule might be inapplicable. It makes no automatic conversions. Every covered address remains provisional. Numbering differences outside those rules are possible. Check the wording in context before proposing any link. The `caution` table retains original rule lines.

- Inspect `resolution` by edition and source line for the first blocking reason. The native endpoint columns are diagnostic. Only `adjacent` offers navigable candidates, indexed in both directions. Every target member links back to the original range, line and votes in `candidate`. Numeric keys are local. Use `native.snapshot` and `native.segment` for durable references.
- `coverage` distinguishes missing books from those outside OpenBible. It also counts publisher note parts, independently of public eligibility. Each edition checks 344,799 source rows. For these pins the candidate counts are 145,649 in Douay–Rheims, 59,337 in Brenton and 145,732 in WEB British. Overlapping results across editions are intentional.
- `book_run` is an independent publisher-note route for any active source and book. It does not require OpenBible coverage. The report is a private, content-addressed JSON file. Each part retains its note, method and local source. Reruns reuse the same research task until evidence changes. Inspect inherited book names separately. Span reviews, source disagreements and missing text stay unresolved.
- Use the [blind research process](research.md) with the returned task IDs. Supply the original note from the source separately, without the proposal. A proposed item includes one awaiting its critic. A missing witness is unresolved. A revision or adverse critique is challenged. Only an independent reading followed by a critic’s submit result enters the verified count. That count grants no publication permission. A revised investigation requires its own review. Keep human decisions separate.

| Book | OpenBible | WEB British publisher parts located |
| --- | --- | ---: |
| Wisdom | outside source | 7 |
| Sirach | outside source | 3 |
| Tobit | outside source | 2 |
| 1 Maccabees | outside source | 58 |
| 2 Maccabees | outside source | 26 |
| 3 and 4 Maccabees | outside source | 0 |

Douay–Rheims lacks 3 and 4 Maccabees. Brenton contains all seven books. Neither yielded located publisher parts in this sample. Zero describes coverage by these adapters alone.

### Private witness reader

Run `uv run --locked --offline python -m empyreum.review_reader --store ../.local/discovery --input ../.local/discovery/study.json` with both databases in that store. It produces a local HTML comparison and registers citation-only witnesses. See [synthetic inputs and failures](../pipeline/tests/test_review_reader.py) and the [typed input](../pipeline/empyreum/review_reader.py). The JSON document contains version 1, a checked date and entries.

A place requires a non-excluded STEP place identity, an attested occurrence and distinct hypotheses with separate citations. The supplied Scripture address must be checked by the researcher. The tool does not infer an alignment, rank the sites or import coordinates and images. A commentary requires a credited writer, translator credit or explicit uncertainty, edition, locator and qualification. An anthology also requires the compiler. No commentary text or approval fields are accepted. Keep the private JSON and generated files outside Git.
