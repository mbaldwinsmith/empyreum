# Catena • C01–C05

The 2 January 2027 release contains 313 card extracts and 815 interpretive parallels. The owner approved the fourth-round selection for publication with the edition and attribution conditions applied. No approval extends to other editions or future wording changes. The release register binds that decision to each final row. Catena-4 identifies the reviewed editorial batch. Rights labels reference the source families below. Private evidence and review HTML belong outside the repository, the packaged site and all public CI artefacts.

## Release sources

- The 1,111 historical selections use the [Fathers series](https://www.tertullian.org/fathers2/), [additional early translations](https://www.tertullian.org/fathers/), the historical Allies and Wensinck editions and the sources identified in the reader. Preserve the [Historical Christian Faith notice](https://github.com/HistoricalChristianFaith/Writings-Database/blob/918777ebb8ab0973235d00d163488bc853e161d0/README.md). Only the old translation is used from modern transcriptions. Normalisation removes markup and note markers and collapses spacing.
- The 17 Empyreum machine translations use Greek or Latin selections. Edition credits, including the University of the Aegean’s 2006 Digital Patrology project, accompany the words. Ancient editions supply the base text. Minor orthography and punctuation follow the credited sources. No modern facing English or critical apparatus is imported.
- Keep contextual labels visible. Scripture cited in a work, anthology headings, imagined speech and objections do not all represent the author’s own position. Keep the citation separate from the excerpt edition.
- Five targets lack a new excerpt. Two Great Canon readings await an edition check. One Palladius and one Aphrahat parallel await confirmation of reuse rights. Jacob of Serugh still lacks a verified source extract.

## Initial research batch

The input was the packaged Empyreum site built from 5e2f60fb3b7a5b2776b7f7ea40ec85d726111e8f (run 53312324360). The existing 48 Desert readings stay unchanged.

| Scope | Targets | Candidates |
| --- | ---: | ---: |
| C02 • John | 25 | 25 |
| C03 • Contemplative | 16 | 16 |
| C04 • Other cards, including 14 adjacent | 275 | 274 |
| C05 • Interpretive parallels | 817 | 817 |

These are candidate assignments. Some share wording. 998 spans match packaged paragraphs and 108 match normalised external transcriptions. A further seven short historical selections and 19 draft translations have evidence at selection level. C03 includes 14 draft translations and two historical English selections. The remaining five translations are in C04. Jacob of Serugh, homily 198, still needs source text.

## Rebuild the private review

Extract the private evidence ZIP outside the checkout. Use the packaged directory containing index.html and the writing files. Run from the repository root with the pipeline environment active and choose an unused output filename.

```sh
python dev/catena-review.py /path/to/packaged/site /path/to/evidence /private/review.html
```

The tool verifies target revisions, evidence digests and Unicode character spans. For local writings it also compares the packaged text. External source files require separate collation. The review page works offline except for outgoing links. Search by title or reference and filter by concern. Headings, Scripture and quoted opponents can all appear in a patristic paragraph. Inspect who is speaking before attributing words. C04 used assisted selection and C05 ranked spans automatically within the referenced paragraphs. Check the interpretation against every passage in a group. Keep qualified links qualified. Hold any doubtful match. Check the 19 Greek and Latin renderings against the stated edition with a competent reader.

## Publication workflow

Keep one canonical copy of each already packaged work. Store a short excerpt alongside a paragraph locator and digest, so readers can move directly to the context. For new works start with credited selections. Add complete editions separately only when rights, provenance, reader demand and offline storage warrant it.

1. Verify the source, author, edition, speaker, span, relevance, translation and redistribution basis. Record editorial, rights and publication decisions separately. No automated check grants approval.
2. For individually cleared selections only, set state to released and calculate empyreum.excerpts.fingerprint on that final row. Put that row in sources/alpha/excerpts.json and use the digest as a key in the cleared object in sources/alpha/excerpt-release.json. Each decision needs editorial, rights and publication references. Never copy the whole private packet into Git.
3. Rebuild and test the full site. Any change to a released row requires a new decision. A changed connection revision, parallel or packaged source paragraph fails validation. External spans are checked against private contexts during review. Public builds check their metadata and decision fingerprint without fetching external sources.
4. Withdraw by removing the row and its decision and adding the target key to withdrawn. Rebuild the site and refresh offline caches.

