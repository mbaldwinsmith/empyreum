# Catena • C01–C05

The branch adds a reader and a review process. The public registers start empty. Private evidence and review HTML belong outside the repository, the packaged site and all public CI artefacts.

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

## Private batch SHA-256

```
23ad97fb095c6e85148953e3042f6de503521bcaafeca2982a34cc8acef72b34  proposals.json
f3047209029f2b21e8ccaea03bb81b29a50b74a8001b151bc8f72c72b7d2c681  index.json
47997701434a28866c4c7a74670096487a2e5ae46584d002d051ea6da3b8de0d  contexts.json
```
