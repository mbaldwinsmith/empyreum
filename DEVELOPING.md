# Develop Empyreum

Run commands from the repository root. Install Python 3.12.16, uv 0.13.15 and Node 24.24.0 with npm. The version files and lockfiles define the development environment.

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

The [public format](contracts/README.md) has one small synthetic [valid example](contracts/examples/valid.json) and one [invalid example](contracts/examples/invalid.json). Choose them in that order in the local reader. Check the two lines appear in sequence, the second file produces a validation error and the original lines remain. The local preview accepts one file up to 1 MiB. These examples and the source archives stay outside the Vite bundle.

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

A clean inventory is a baseline for parsing. This stage does not populate verse text, certify readings or export a public catalogue.
