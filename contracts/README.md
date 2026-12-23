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
- `read.html` uses the same text-only projection inside a standalone reader. The original publisher-note slot contains a neutral gap notice for a note-only address. No original note or relationship data leaves the private store.

The staged upload test verifies all representations against the [batch pins](../sources/alpha/release.json). A changed layout requires a compatible reader or a new directory version.
