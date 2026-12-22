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
