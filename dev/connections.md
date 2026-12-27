# Reviewed connections in Cosmos

G08, H10 and I09 · 27 December 2026 · web/src/connections.ts, layers.ts, atlas.ts and main.ts, pipeline/empyreum/cosmos_release.py, sources/alpha/cosmos*.json and pipeline/verify_alpha.py.

## What a connection means

Each star names one editorial claim. Its separate suggested readings are an invitation to compare passages. A link alone makes no claim of quotation, transmission or consensus. Related connections are navigation aids. A reciprocal link does not reverse a family relationship. The study passages use WEB British printed addresses and cannot be joined across editions by verse number.

The online projection has 35 records and 85 ranges. The source list uses a version, edition, snapshot and items. Each item has a stable handle, full editorial revision, group, subject kind, category, title, claim, source locator, optional context, related handles and reading tuples (label, book code, chapter, start and end). The builder resolves endpoints to the exact edition. The reader receives a route plus the entire sequence of segment IDs so that an interior verse can find the connection. Optional writing digests point to the approved archive. Each optional word span contains labelled routes to one named source revision.

## Sources and permitted scope

* Use editorial descriptions and citations only for the external patristic texts. The linked editions have their own credits. The integrated historical readings retain the H16 and H19 credits and conditions. See [source decisions](../sources/alpha/README.md).
* USCCB, Orthodox Church in America and Church of England examples identify dates, services, selections and alternatives. Do not import their translated Bible text, liturgical wording or calendar databases under this decision. Consult [USCCB permissions](https://www.usccb.org/committees/divine-worship/policies/copyright-permissions-requirements), the [OCA notice](https://www.oca.org/readings/daily/2027/05/02) and the [Church of England guide](https://www.churchofengland.org/sites/default/files/2026-09/a-brief-guide-to-liturgical-copyright-4th-ed-2024_4.pdf).
* Word comparisons refer to selected forms in the [language register](../sources/languages.json). The OSHB slash represents segmentation. Normalised Greek comparison spelling differs from Swete’s opening capitals. Preserve credits for WLC and OSHB, Swete and First1KGreek, Holmes and the SBLGNT, MorphGNT and the Clementine Vulgate. Consult the register for the distinct text and annotation licences. No new annotation or corpus is distributed.
* Offline distribution of these connection records is outside this release. The checked stand-alone editions remain separate.

## Checks and withdrawal

Run `python dev/check-connections.py` for synthetic checks. The Pages run also checks the staged projection against actual Scripture segments, approved writings, word routes, positions and source forms. Keep the independent readings, critiques and human decisions outside the public repository. Confirm the exact claim revision before adding an item. Update the release digest only for a reviewed projection. To withdraw a record, remove it and all related handles, mark its full revision withdrawn and rebuild. Update the staged inventory assertions for any new selection. Do not replace a missing link with another reading.

Check the live route `?view=connections` with both the list and the graphic. Follow a reading, use References to find the original star, and open its Details again. Also check a credited text, two identically named people and a word comparison. Wider identity coverage, all-view route preservation and other editorial batches remain independent tasks.
