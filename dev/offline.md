# Offline library

J07 and J08 · Codex · 27 December 2026 · pipeline/empyreum/shelf.py, pipeline/empyreum/offline, web/index.html and pipeline/verify_alpha.py.

The Pages build verifies each complete English edition against the release register before producing the offline catalogue. The manifest points at the dedicated offline library. Its service worker scope is that directory alone. The worker carries its own fallback page and fetches a fresh catalogue on connected visits. Only a reader's explicit save action adds an edition to Cache Storage.

Each edition is a single HTML document with embedded Scripture, credits and reader. The SHA-256 of that document is its pack revision. A save checks the byte count and digest before one atomic cache replacement. An older reader of the same Scripture snapshot remains readable if a save fails. A different source snapshot requires replacement. Copies outside the current catalogue cannot be opened through the library. Removal leaves bookmarks and notes alone. A disconnected browser cannot know of a withdrawal until it reconnects and updates. Standalone downloaded files remain outside browser management.

## Checks

Run `node --test dev/check-offline.mjs` on Node 24. It tests successful storage, an outdated reader, changed source, byte damage, interruption, cancellation, quota, HTTP failure, navigation fallback, missing copies and scope boundaries. The worker harness simulates the network and browser cache. The Pages workflow tests the real edition inventory, matching worker shell, manifest, sizes and checksums during packaging.

For a device check, use a disposable browser profile on HTTPS or localhost. Open the offline library and save one edition. Open it and choose a passage. Close the tab and disconnect. Launch the bookmarked offline library and read again. Reconnect and remove the copy. Reload and confirm that the edition can be saved again. Repeat with browser storage disabled and verify the separate download option.

## Scope

J09 remains separate. The existing online reading guide and the English text downloads have different release scopes. Do not put online-only guide content, candidate records or private review files in the offline catalogue. A future standalone trail needs a checked inventory of its texts, evidence, licences and remote-only links, plus withdrawal tests.

## Installation and reading checks

The offline library offers installation when the browser supplies an install prompt. The menu instructions remain available otherwise. Open the installed library before saving editions because browser storage can be isolated between contexts. Review text counts, gaps, revision, size and source credit before saving.

Run `python web/tests/offline_library.py http://localhost:4173/empyreum/` with CHROMIUM set to the test executable. This uses a disposable browser context, saves each actual pack, closes the tab, disables the network and reopens the saved readers. Removal must prevent a fresh visit to the previous URL. It does not simulate native installation, browser restart or operating system storage eviction.

## J04 private listening test

Use Python 3.12 and FFmpeg built with the CMU Flite filter. Give the script one packaged English edition and its native book, chapter and verse labels. The final argument must be a new private directory outside the site.

```sh
python dev/audio-preview.py web/dist/scripture/2b109e276efe831d20ffb722b73b165f7ec3300b9a9d99ae110de4a0046fdd15/read.html DAN 3 57 58 /tmp/benedicite
```

Open index.html locally. The public-domain Douay–Rheims text comes from the registered eBible.org edition. The script checks the full text batch and uses the same lines for the visible transcript and speech. It renders the SLT voice at 88% tempo, records a WAV digest and embeds playback controls. Check that audio waits for the listener, Space starts and pauses it, and the transcript remains visible without playback. See the [Flite licence](https://github.com/festvox/flite/blob/master/COPYING) and [CMU ARCTIC publication](https://www.isca-archive.org/ssw_2004/kominek04b_ssw.pdf). Keep the generated preview private until recording permissions, offline reuse and spoken accuracy are reviewed separately.
