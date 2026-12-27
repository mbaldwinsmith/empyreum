# Offline library

J07 and J08 · Codex · 27 December 2026 · pipeline/empyreum/shelf.py, pipeline/empyreum/offline, web/index.html and pipeline/verify_alpha.py.

The Pages build verifies each complete English edition against the release register before producing the offline catalogue. The manifest points at the dedicated offline library. Its service worker scope is that directory alone. The worker carries its own fallback page and fetches a fresh catalogue on connected visits. Only a reader's explicit save action adds an edition to Cache Storage.

Each edition is a single HTML document with embedded Scripture, credits and reader. The SHA-256 of that document is its pack revision. A save checks the byte count and digest before one atomic cache replacement. An older reader of the same Scripture snapshot remains readable if a save fails. A different source snapshot requires replacement. Copies outside the current catalogue cannot be opened through the library. Removal leaves bookmarks and notes alone. A disconnected browser cannot know of a withdrawal until it reconnects and updates. Standalone downloaded files remain outside browser management.

## Checks

Run `node --test dev/check-offline.mjs` on Node 24. It tests successful storage, an outdated reader, changed source, byte damage, interruption, cancellation, quota, HTTP failure, navigation fallback, missing copies and scope boundaries. The worker harness simulates the network and browser cache. The Pages workflow tests the real edition inventory, matching worker shell, manifest, sizes and checksums during packaging.

For a device check, use a disposable browser profile on HTTPS or localhost. Open the offline library and save one edition. Open it and choose a passage. Close the tab and disconnect. Launch the bookmarked offline library and read again. Reconnect and remove the copy. Reload and confirm that the edition can be saved again. Repeat with browser storage disabled and verify the separate download option.

## Scope

J09 remains separate. The existing online reading guide and the English text downloads have different release scopes. Do not put online-only guide content, candidate records or private review files in the offline catalogue. A future standalone trail needs a checked inventory of its texts, evidence, licences and remote-only links, plus withdrawal tests.
