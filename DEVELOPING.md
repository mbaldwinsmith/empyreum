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
