# Offline reading and release checks · 29 December 2026

## Installation and saved journeys

J07–09 were checked against the complete deployed package at dce0193. A reader confirmed the physical Android installation and offline test. Automated checks separately saved and reopened all three English editions, removed copies, tested broken updates and recovered the three-passage Maccabees trail at 320 and 1,200 CSS pixels. The checks cover storage errors and withdrawals on reconnect. They do not guarantee that an operating system will retain a browser cache.

The candidate uses a new gold star and open book with an opaque, full-bleed navy background. The 512 px maskable icon keeps the symbol inside the central 80% diameter. Standard PNGs are supplied at 192 and 512 px. The launcher chooses the final mask. The candidate was inspected with round and rounded-square crops. The live device test used the previous artwork. To regenerate the PNGs, render pipeline/empyreum/offline/empyreum.svg with @resvg/resvg-js 2.6.2 at each width. Keep the source, both exports and manifest together.

The offline worker now checks the saved trail revision before any disconnected fallback. Reconnecting from an older tab removes stale trail controls and the invalidated entry. A retired saved URL leads back to the library even without a connection. The browser can learn of a new decision only when it reconnects.

## K01 · Performance

The local host was Linux x86-64 on an Intel Xeon Platinum 8573C with headless Chromium 133.0.6943.0. The test used the complete uncompressed Pages site over loopback, WebGL disabled and a fresh context each time. The 393 px profile uses touch emulation and 4× CPU throttling. The 1,366 px profile runs at normal speed. Both use a height of 840 CSS pixels.

Results are medians of three runs. Time to text includes navigation and opening the first book. Search time includes opening the controls, typing Benedicite and opening the result. Bytes are completed network transfers through first reading. Frame time is the 95th percentile over 60 animation intervals during keyboard rotation. Memory is peak sampled JS heap, excluding graphics memory and browser overhead.

| Measurement | Desktop | Desktop limit | Mobile simulation | Simulation limit |
| --- | ---: | ---: | ---: | ---: |
| First reading | 1,415 ms | 3,500 ms | 4,700 ms | 8,500 ms |
| Transfer | 4,000,588 B | 8,000,000 B | 4,000,588 B | 8,000,000 B |
| Title lookup | 496 ms | 1,500 ms | 1,540 ms | 3,000 ms |
| Frame interval p95 | 50.1 ms | 120 ms | 100.1 ms | 200 ms |
| Peak JS heap | 33.9 MiB | 160 MiB | 35.3 MiB | 180 MiB |

One simulated run reached 233.3 ms p95. The CI threshold applies to the median. Keep the raw runs when diagnosing spikes. These are provisional regression limits. K01 remains open for an instrumented run on a named modest handset. Record model, OS, browser, connection, graphics mode, temperature state, cold-cache timings, trace memory and frame intervals on that device before assigning a physical-device budget.

## K02–03 · Staging and verification

Follow [the complete build](core-acceptance.md#repeat-locally) through verify_alpha.py, using the current checkout. Keep the build shell and node_modules from that same checkout. The initial Phase 1 rehearsal reused the complete approved Pages data, rebuilt the offline library and rechecked the complete output. The package adds the following under release/.

- ATTRIBUTIONS.md includes the code terms, runtime dependency notices, Scripture and language credits and guided-reading notices.
- licences.json separates the software inventory and content register. An edition’s data and annotations can have different terms.
- credits.json resolves individual connections, readings, services, witnesses, dates and guide steps. Scripture segments inherit the credited edition snapshot. Printed indexes point back to the credited works.
- NOTES.md and RESTORE.md identify the version, limits and recovery procedure.
- manifest.json covers every other file by path and SHA-256. SHA256SUMS outside the ZIP covers the archive and manifest.

The policy file pins the complete staged file inventory by section, including paths. A changed approved asset also requires review. Use the read-only inspection command below and compare with the last approved release. Examine the changed paths against the source decisions, notices and permissions. Update only reviewed section values. Never let the build update the policy automatically. The current baseline includes the new icon and worker.

Run from the repository root with Node 24, Python 3.12, Python Playwright and Chromium. Use a new temporary directory. The package layout mirrors the GitHub project subpath.

```sh
node --test dev/check-offline.mjs
python dev/test_release.py
python dev/release.py web/dist --inspect
out=$(mktemp -d)/candidate
python dev/release.py web/dist --version "$(git rev-parse HEAD)" --out "$out"
(cd "$out" && sha256sum -c SHA256SUMS)
python dev/release.py "$out/empyreum" --verify "$(awk 'NR==2{print $1}' "$out/SHA256SUMS")"
python -m http.server 4392 --bind 127.0.0.1 --directory "$out"
```

From another terminal, set out to the same candidate directory and run the packaged browser checks.

```sh
url=http://127.0.0.1:4392/empyreum/
python web/tests/offline_library.py --site "$out"
python web/tests/performance.py "$url"
python web/tests/core_reader.py "$url"
```

## K04 · Isolated recovery

[Pages run 52514671238](https://github.com/mbaldwinsmith/empyreum/actions/runs/52514671238) supplied the older shell. [Run 52554320728](https://github.com/mbaldwinsmith/empyreum/actions/runs/52554320728) supplied the current data. Both downloaded archive digests matched GitHub. The rehearsal switches a loopback origin between unpacked builds and a disposable withdrawal fixture. It never alters the input directories.

```sh
python web/tests/recovery.py /path/to/older/site /path/to/candidate/empyreum
```

The saved John 3:16 bookmark survived closing Chromium and restarting offline. A corrupt replacement left the previous edition readable. The valid update then succeeded. After a simulated M3 withdrawal and reconnection, the previous reader assets worked against current data. The shared passage and bookmark survived. The retired trail was unavailable and its old link offered a return to the library offline. For actual recovery use the [restore procedure](restore.md) and rebuild with current decisions.
