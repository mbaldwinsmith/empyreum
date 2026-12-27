# Identity and public files · v1

Allocate durable IDs once and retain them in the catalogue. Use the prefix below, a colon and an opaque ASCII key. Production keys can use UUIDs. Never derive identity from a label, position, spelling, checksum or array index. The source register’s id is the edition key. IDs are unique within their kind across the catalogue.

| Kind | Meaning and revision rule |
| --- | --- |
| edition | A named textual witness. Preserve edition identity when refreshing a publisher export. |
| snapshot | An immutable import of one edition, its exact input digests and adapter version. Store retrieval history separately. |
| segment | A local unit within one edition. Preserve this ID across verified label corrections. Store label, sequence, text and note anchors against the snapshot. |
| passage | An editorial unit spanning one or more ordered local segments, including parts of a verse. Keep unmatched segments readable. |
| occurrence | A particular word or component in a segment. Store its native ID, source text, language, direction and order per revision. |
| span | An ordered list of occurrence IDs in a specific snapshot. Preserve discontinuities. Never reuse a span after an unverified tokenisation change. |
| lexeme | A language and dictionary specific lexical entry. An occurrence can have zero or several proposed analyses. A lookup key has no authority to merge them. |
| entity | A person, place, work or other subject independent of aliases. |
| evidence | A cited edition, snapshot and locator, with context and provenance. Independent witnesses have independent evidence IDs. |
| assertion | A directed claim with typed endpoints and relation. Its reverse index points to the same claim. |
| revision | Immutable wording, endpoints and evidence for one assertion. Approval is specific to that revision. Reopen review if any input changes. |

A split or merge with no certain identity match gets new IDs and an explicit lineage record. Preserve prior URLs and surface uncertainty. Resolve reference aliases against an edition and local order before considering any parallel.

## Worked example

All keys below are synthetic. The same segment `segment:q` is labelled 8a and later corrected to 8α. In both snapshots, the passage’s ordered segments remain `[segment:q, segment:r]`, even if imported in reverse. One occurrence `occurrence:w` in q has competing analyses `lexeme:a` and `lexeme:b`, each with an independent source. No sense is selected by default.

In a translation, `span:f` contains w alone, while `span:g` contains two ordered occurrences in another edition. The proposal `assertion:k` links f to g. Two distinct witnesses `evidence:u` and `evidence:v` support `revision:m`. Replacing v creates a new revision. Search and occurrence lookup remain available even if the translation proposal is withdrawn.

## Public catalogue

The first exchange file carries a single edition, its source credit and ordered local readings. The schema permits unlinked text. The wider identity model above guides later tables and versioned exports. No private notes, proposed alignments or review decisions are legal fields. Structural validation cannot grant rights or approval. The private export process must select eligible records before creating a catalogue.

Generate the schema from the repository root with `uv run --locked --directory pipeline python -m empyreum.catalogue` or run `uv run python -m empyreum.catalogue` inside pipeline. Then run `npm run types --prefix web`. Keep examples under contracts, outside the reader build.

## Local reading bundle v1

The separate [bundle schema](bundle.v1.json) carries a private collection of editions for chapter navigation. It confers no approval. Each edition has its own source snapshot and credit, language, direction and ordered books with display names and aliases. The order of books, chapters and verses in the arrays is authoritative. Never sort printed labels numerically or jump between editions by assuming the same address has the same meaning.

The reader checks that each edition occurs once, book names and codes are unique within the edition, chapter labels within the book, verse labels within the chapter and segment IDs within the edition. A `publisher-note` occupies an address with no running text and remains distinct from Scripture. The old catalogue format stays unchanged.

After changing the Python bundle model, run `uv run --locked --directory pipeline python -m empyreum.bundle --schema` and `npm run types --prefix web`. Both schema and type pairs are checked by `python3 check.py`. Change the format identifier for incompatible changes.

## Private study file v1

The [study schema](study.v1.json) wraps a complete v1 reading bundle with verse-anchored publisher references. See the [synthetic example](examples/study.json) and [relationship vocabulary](relationships.md). Each origin and every target must exist in the named edition. An ordered range includes all its members once. The reader derives incoming evidence from this list. A printed-only reference has no targets. If the two input formats disagree on the note label, preserve both values in `difference`. The structural anchor still identifies the note. The format carries no editorial decisions.

Version 1 passage fragments use `#v1/{edition ID}/{snapshot ID}/{c or v}/{segment ID}`. A chapter uses its first segment and a verse uses its own. Never guess a destination by label or array index. Reject a stale edition, unknown segment or non-initial chapter anchor. A range uses `#v1/{edition ID}/{snapshot ID}/r/{first segment ID}/{last segment ID}`. Both endpoints must exist in the same chapter with the last strictly after the first. Include both endpoints and every intervening segment in native order. A single segment uses `v`. Split cross-chapter searches into one result per chapter. The same fragment acts as the local bookmark key.

Regenerate with `uv run --locked --directory pipeline python -m empyreum.study --schema` and `npm run types --prefix web`. Regenerate this schema whenever the nested reading model changes.

## Scripture alpha

The build inserts an inert catalogue into the shell with an edition’s source, credit, direction, title, notice, book count, download size and SHA-256 pins for its address index and phrase data. Only the checked build can supply this catalogue. Each directory under `scripture/` uses the snapshot key without its prefix.

- `index.json` contains ordered tuples of book code, name, aliases and chapters. A chapter tuple contains its label, address rows and the hash of its chapter file. Address rows contain the opaque segment UUID in hex, printed label and a note-only flag (0 or 1).
- Numbered JSON files contain one array of strings per chapter, in source order. Numbers start at 1 within each edition and are file locators only. Stable links use the original fragment scheme.
- `search.json` contains these same arrays in order. Gaps are excluded from searches.
- `read.html` uses the same text-only projection inside a standalone reader. The original publisher-note slot contains a neutral gap notice for a note-only address. No original note body or relationship data is included in a standalone download.

The staged upload test verifies all representations against the [batch pins](../sources/alpha/release.json). A changed layout requires a compatible reader or a new directory version.

The online catalogue additionally carries `references` using the existing study pointer format with an empty note, explicit tag and no difference. A `parallels` group consists of tuples containing edition ID, segment ID, native display label and source citation. Both are projections of a separately pinned release. Imported private bundles cannot supply a public catalogue.

## Word study v1

An online-only meta tag pins `words/index.json`. Its version, source records, modes, book names, ordered labels, per-file hashes and directed spans are described by [the reader types](../web/src/wordIndex.ts) and checked by the [upload tests](../pipeline/verify_alpha.py). Each edition has 64 numbered JSON lookup partitions and one JSON file per book. The reader loads one book for chapter navigation and a worker fetches a partition per search. The local query stays in the worker. The host can observe the partition number.

A book contains ordered verse arrays. A string preserves spacing or punctuation. A token tuple contains opaque ID, original spelling, searchable form, upstream ID, an array of lemma/grammar/normalisation analyses, and a variant label. Missing analyses stay empty. Each posting is `(book * 10000 + row) * 1000 + occurrence` with zero-based indices within this exact pack. Never persist this integer as an ID. Search keys combine mode and normalised term within one edition. The bucket starts at zero and folds Unicode code points by multiplying by 31, adding the current value and taking the remainder modulo 64.

Use `?words#w1/{witness stamp}/{book}/{chapter}/{occurrence ID}` for a selected word. Omit the final component for a chapter. Each stamp binds the archive inventory and tokenisation version. Reject missing IDs and mismatched book or chapter. The comparison record contains the exact revision, verb, basis and two ordered arrays of endpoints. A return action preserves the original direction.

## Source network v3

The inert `network` payload in the online shell has a [release digest](../sources/alpha/network.json). It binds version 3, source and numbering credits and hashes, ordered [OSIS, USFM] book tuples, immutable edition snapshots, per-edition audit counts, distinct matched rows, cross-book count, directed [from, to, count] book tuples and one SHA-256 hash per book. Book indices are zero-based within this payload. Reference chapter and verse numbers are one-based printed labels. Resolve a reading through its edition index to get the stable segment ID.

Each `network/<hash>.json` contains tuples in source order. For example, `[18,390,6,0,1,1,42,1,1,1,3]` means line 18, 390 votes, eligibility bits 1 and 2, Genesis 1:1 to John 1:1–3. The fields are line, votes, mask, origin book, chapter, verse, target book, first chapter, first verse, last chapter, last verse. Bit zero refers to the first snapshot. The v3 batch has at least one bit set on every published row. A missing edition bit permits only book evidence in that edition. Each endpoint book holds one copy of a row, with a single copy for an internal reference. Deduplicate on source digest and line, including reverse lookup and overlapping target ranges. Fail closed on a changed file. No word links, reviews, private database keys or third-party verse text belong in this projection.

The row layout is unchanged. Version 2 adds `moves`, one array per snapshot in bit order. Each inclusive run is [book index, source chapter, first verse, last verse, native chapter, native first verse]. Within the run, each successive source label advances one native label. Apply runs only after checking the edition bit. An address outside the runs retains its number **only in an eligible row**. Translate origin and both endpoints before testing proximity to a star. The producer checks every intervening member for contiguous native order. Keep the original tuple for direction, votes, evidence and corrections. For example, [18,51,1,19,50,3] maps the body of the Miserere in a numbered-heading edition. The compressor may split a run around a withheld address.

`cautions` holds [USFM code, chapter, low verse, high verse, notice] in source numbering. A notice applies to any intersecting origin or target. `recovered` counts newly navigable source lines once across all editions. The independent release check expands the original ZIP, resolves the moves against each public index and counts each range once.

`publisher` carries a source snapshot, extra printed locators in the reader pointer format and [origin book, target book, pointer index] tuples. Indices refer to that snapshot’s original references followed by the supplement. The UI joins these arrays in memory only in the online reading edition. The pinned Golden Thread catalogue, original tag IDs and standalone copies are unchanged. Book links may refer to a different edition by name. Chapter and verse membership always requires the source snapshot.

Version 3 adds `spans` keyed by archive line. Each value holds the two ordered row tuples of a target split between adjacent books. For line 30650 the first tuple spans Lev.27.34 and the second Num.1.1. The same two tuples are indexed separately in their respective book groups, with matching eligibility bits. Use both tuples to reconstruct the original reference and display both reading buttons from either side. Distinguish source lines from contributions to book groups. For a combined ending, the final two source positions can share one verified destination.

## Constellation layers v1

The guide’s `layers` field holds version 1, `searches`, `hits`, `cards` and `centre`. The Empyrean centre names a released revelation search key. The staged check confirms that it opens the Son. Displaying rings creates no new evidence edges. Each search is [key, subject, display label, clauses]. Each clause requires every term within one verse, with exact case, punctuation and word boundaries. Use the first matching clause. Hits keyed by search are [catalogue index, issued segment ID, native display label, clause index]. Resolve the index against the accompanying pinned catalogue before opening a snapshot-specific link. These searches supply no entity IDs. Each card key must be a released witness ID. Values give subject, author or source, work, tradition and role. Rebuild the entire guide with the corresponding release pins. Online layers are excluded from standalone editions.

## Reception index v1

The [publication record](../sources/alpha/reception-release.json) pins the approved projection, register and edition index. The packager checks scope, revocation and hashes before writing `reception-{sha256}.json`. It advertises the digest in the online page only. Check that file before loading it into the panel. The reader starts without downloading the index and can continue to read Scripture if verification fails.

A private HTML review copy wraps one inert JSON element with ID `reception-data`. Verify its exact UTF-8 bytes against the local [packet digest](../web/src/packet.json) and its edition and snapshot against the current listings before use. The app reads the JSON substring only. Never render the wrapper in the app.

The payload holds a version, register digest, edition ID, edition name, snapshot, source credit object (`credit`, `source`, `license`, `changes`), two dictionaries (`authors`, `works`), address groups and bibliography links. The credit object is named `index`. A group is [book name, source code, chapter, verse, segment suffix or empty string, entries]. Each entry is [SermonIndex ID, zero-based attribution index, zero-based work index]. Empty titles mean unconfirmed. Repeated labels retain separate IDs. Keys belong to this register revision. A segment suffix enables a same-address jump in the named edition only. Empty suffixes cannot be followed in either direction. A link is [collection, edition or provider, title with section context, HTTPS URL]. These records supply no authority grade, doctrinal assertion, public graph edge or quotation permission. [Rebuild and verification](../dev/README.md#fathers-and-tradition-import).

## History review v1

Review projections start private. Only an exact projection with an active H16 release may be distributed. The full JSON digest pins the edition, snapshot, book labels, periods, texts and exceptions together. Array offsets are local to that single file. Do not use them for persistent links.

Each period records its name, one kind (event, reception, manuscript or edition) and zero or more proposed dates. An empty list means unknown. Each proposal has positive inclusive AD start and end years, an explicit approximation flag, a named source and an HTTPS locator. Keep alternative proposals together. Do not compute a midpoint, infer dates from a life span or use reception dates as Scripture dates. A series range dates the collection as a whole. The first proposed range determines the list order.

Each text refers to a reception period, a pinned source path and input digest, a comparison volume and section, a credit, a numbered unit and paragraphs. A verse jump requires the first printed address and an exact local segment under the specified snapshot. A contradictory structured heading yields a conflict with no jump. Absence of that heading leaves a printed-only link. Neither kind of address establishes authorship or interpretation.


The published directory replaces each paragraph list with an empty array and adds `body`, the SHA-256 of the encoded paragraph array. Verify the directory against the release marker and compiled pin, then verify each requested body before rendering. Only a full-text search needs the complete collection. Its digest matches the accepted projection. Individual texts, directory and collection are content-addressed JSON beneath `history/`. The original local review reader also accepts the complete pinned projection.

## Liturgical Year and early writings review v1

The private projection pins the WEB British edition, snapshot and display name. It contains two separately reviewable lists, `calendar` and `texts`. Its digest authorises only a local preview. Neither list is part of a website data release.

- Each calendar use has a rite, jurisdiction, date basis, cycle or explicit bounds, and services. Each service has a feast, local ISO civil date, fixed or movable classification, name, source URL and selected readings. Keep services sharing a date as separate records. Never move to the next date on a miss.
- A reading holds its role, book code, chapter and ordered inclusive verse pairs. For example, a synthetic test reading `["Lesson","ABC",3,[[1,2],[5,5]]]` opens two separate destinations. Check every verse before resolving each range. A missing or annotated verse blocks that range. Do not expand a partial verse silently or bridge a gap. Store alternate forms as distinct choices.
- Each early writing has a title, attribution label, ANF volume and section, input paths and digests, two comparison scores and ordered paragraphs. Source paths and titles are review locators only. Preserve the distinction between accounts, attributed works, alternate versions and fragments. Public distribution requires a separate decision for each list.
