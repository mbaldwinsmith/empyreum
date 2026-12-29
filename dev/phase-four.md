# Phase 4 · Deployment record

29 December 2026 · [Empyreum](https://www.empyreum.live/) · [Published build de9305f](https://github.com/mbaldwinsmith/empyreum/commit/de9305fccd54c734288e1cabe7c2bce9bcfce2d2) · [Pages workflow](https://github.com/mbaldwinsmith/empyreum/actions/runs/52594923216)

The owner authorised publication of the reviewed reader changes to main. The [rehearsal report and independent reader sheet](release-review.md) describe the candidate. This deployment does not close the remaining first-edition acceptance gates.

## Verification

- The served manifest matched the local candidate byte for byte. Both local builds produced the same archive and manifest. An initial browser check timed out at storage registration through the test proxy. Both disposable contexts passed with the proxy certificate exception applied to the browser process. Separate HTTPS downloads verified 21 files against the trusted manifest. The live checks sampled the home page, assets, credits, release documents, offline library and all three downloadable editions.
- In fresh Chromium sessions at 393 and 1366 CSS pixels, the reader reopened Daniel 3:57–90 and the Eucharist connection. The references retained Roman Sunday Lauds and the evidence named St Augustine of Hippo. The Prologue opened offline with all 14 verses, Greek word study and no audio. Removal was checked in disposable profiles.
- The previously timed-out `web/tests/reviewed_routes.py` completed against the complete local package at both widths. It checked all 37 coded connections per width and the trail correction previews.
- For recovery, see [restore instructions](restore.md) and the previous text-only commit `89a7515b35b988d40ca7cbc15d4b87fd13920de9`. Respect all current withdrawals when restoring.

| Local release file | SHA-256 |
| --- | --- |
| ZIP | `35bb4595b357e937e846922f655bfecfda864cb847647d94e585485a3902eb39` |
| Manifest | `ff348e238163c46d86b1c88780abc9ccd37f01361692473eed9b979172455ab0` |

## K01 · Three-run medians

Local Chromium 133 on a shared Linux Xeon Platinum 8573C host. The simulated phone uses a 393 px viewport and fourfold CPU slowdown. Both profiles use software rendering. [Method and budget definitions](phase-three-performance.md) apply.

| Run | Profile | First text (ms) | Transfer (bytes) | Search (ms) | Frame p95 (ms) | Peak JS (MiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Initial | desktop | 1345 | 4014115 | 385 | 50.1 | 31.0 |
| Initial | mobile-simulation | 4950 | 4014115 | 1097 | 249.9 | 30.8 |
| Repeat | desktop | 1083 | 4014115 | 400 | 33.4 | 31.2 |
| Repeat | mobile-simulation | 3442 | 4014115 | 958 | 150 | 32.1 |

The first mobile frame result exceeded the 200 ms budget. The repeat used unchanged budgets and passed. The cause of the variation is unresolved. Physical phone performance and screen-reader use remain unverified for this build. Independent Catholic and Orthodox reader checks and the complete interaction matrix remain open. Recording work remains deferred.
