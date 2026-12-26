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
