# Empyreum | Biblical data pilot

> Historical experiment. The [full import study](../import-kit/Empyreum-Import-Study.md) supersedes this plan. Run `python3 pilot.py` in this folder to generate both output files locally.

**Original pilot scope**  
Use eBible.org’s Douay–Rheims and Brenton editions for the original Daniel 3 journey. Add the World English Bible British Edition with Deuterocanon (WEBBE) to test a modern English reading and a third numbering scheme. Keep STEP Bible and OpenBible.info as independent suppliers of possible links. The publisher’s book inventory, a Church’s canon and a printed verse label each answer different questions.

## What is in this folder

- **sources.csv** lists 13 candidate datasets or components, source and rights links, credit wording and import cautions. Only the three English editions contribute text to this sample.
- **output/comparison.csv** opens directly in a spreadsheet. It contains nine short opening fragments with local references, source URLs, credit and review state.
- **output/pilot.sqlite** and **schema.sql** show a small working database and its table definitions. The database is for private review. No rows have human approval.
- **pilot.py** rebuilds the example from **sample/** and **sources.csv** using Python 3.10+ with SQLite. From this folder run `python3 pilot.py` or `py pilot.py` on Windows. This regenerates the two files in output. No network, account or package installation is necessary.

The pilot uses short excerpts manually transcribed from the linked chapter pages on 22 December 2026. The JSON examples illustrate a subset of USJ. Their hashes identify the supplied samples only. The publisher archives have not been downloaded or tested here. No complete Bible, automated editorial judgement or production importer is included.

## A practical check on the model

| Passage | [Douay–Rheims](https://ebible.org/engDRA/DAN03.htm) | [Brenton](https://ebible.org/eng-Brenton/DAG03.htm) | [WEBBE, Greek Daniel](https://ebible.org/eng-webbe/DAG03.htm) |
|---|---|---|---|
| All works | 3:57 | 3:57 | 3:58 |
| Angels | 3:58 | 3:59 | 3:60 |
| Heavens | 3:59 | 3:58 | 3:59 |

A single numerical offset fails. Give the invocation a permanent identifier and retain each edition’s own sequence for reading the chapter. Store the text only against the local segment. A second edition can then disagree in wording or order without overwriting the first. WEBBE has both Daniel and Greek Daniel in its [book list](https://ebible.org/eng-webbe/). Keep their book codes distinct.

The [WEBBE note at 2 Maccabees 7:6](https://ebible.org/eng-webbe/2MA07.htm) directs readers to Deuteronomy 31:21 and 32:36. The pilot stores the two targets separately, preserving the note as evidence. Both remain unresolved until their target texts are loaded. This is a route into the Deuterocanon even when a general reference list is sparse. An editor can later decide whether either link warrants a stronger description such as a quotation.

Try these queries against the generated database.

```sql
SELECT edition, book, chapter, verse, excerpt, credit
FROM comparison WHERE passage_id = 'angels' ORDER BY edition;

SELECT source_anchor, target_label, kind, state, note_url
FROM editorial_reference;

SELECT count(*) AS publishable_examples FROM approved_only;
```

The last result is zero. Local tests check the three distinct angel references, nine candidate matches, source credits, two unresolved note targets, duplicate references, note exclusion, foreign keys and the approval filter. A temporary approval is rolled back.

## Extraction and storage plan

1. **Freeze the input.** Download the publisher’s developer archives using the links in sources.csv. Keep the original ZIP, required notices, release or commit, retrieval date, checksum and parser version. Compare each new release to its predecessor. Use versioned snapshots so an update never edits a reader’s quotation in place.
2. **Parse the structure.** Convert USFM with [USFM Grammar](https://pypi.org/project/usfm-grammar/) to [USJ](https://docs.usfm.bible/usfm/3.1.1/syntax.html), retaining markers. Chapters and verses start at milestones and can cross paragraph boundaries. Collect notes, headings, poetic lines and alternative numbering separately. Reject malformed data into a review report. The sample reader only exercises a narrow subset of this process.
3. **Inventory books before mapping.** Compare the actual book list and chapter ranges with each named canon profile. Record separate, integrated, appendix and unavailable material. Test the additions to Esther and Daniel, Psalm 151, Psalm 50/51, Esdras, the Prayer of Manasseh and Maccabees. A book’s presence in [Brenton](https://ebible.org/eng-Brenton/) alone cannot determine its status in a particular Church.
4. **Build alignment candidates.** Index each imported segment by snapshot, book code, chapter and printed verse label. Preserve labels such as 3a and 3–4 as strings. Extend the sample bridge with ordered source spans for splits, ranges and partial verses. Use STEP Bible TVTMS rules as suggestions and retain exceptions. Keep an unmatched reading visible in its own edition.
5. **Extract links separately.** Parse structured cross-references and literal notes. For OpenBible.info retain both endpoints, ranges and the original vote value. Keep the original reference system until it is resolved. Preserve STEP TIPNR identifiers alongside local IDs. Treat different editions of one source as related evidence. Require an explicit witness for theological claims.
6. **Review each revision.** Give a verifier the source, location, edition and exact proposed claim. A critic should check alternative readings and try the journey in the user interface. Keep a human approval tied to that exact revision. A changed claim requires a new decision. Record unresolved references, withdrawn approvals and competing attributions.
7. **Publish a new subset.** Build a fresh static export from eligible approved records. Generate per-book JSON, a compact index of neighbouring nodes, search data, version manifest and credits. Include credits with offline downloads and printed trails. Check that an unapproved example is absent in every view. Keep the working database and internal review notes private.

For the full collection, add distinct tables for canon membership, notes, original-language tokens, people and places, assertions, evidence and editorial decisions. Each assertion can have several evidence records. Index both directions of the graph. Use SQLite for preparation and measure search and pathfinding on mobile before choosing a server.

## Attribution that travels with the data

Keep creator, title, edition, original URL, licence URL, notices and change history together. Credit public-domain texts for traceability. For Creative Commons data retain supplied notices and previous modification statements, identify changes and link the applicable licence. Make the export build fail if a required credit is missing. Separate packages make it easier to identify each licence. Packaging by itself does not settle whether an adaptation must be shared alike.

**Example credits to adapt after import**

- Douay–Rheims, American Edition (1899). Public domain via [eBible.org](https://ebible.org/bible/details.php?id=engDRA). The demonstration reproduces opening fragments.
- Sir Lancelot Charles Lee Brenton, English Septuagint (1851). Public domain via [eBible.org](https://ebible.org/bible/details.php?id=eng-Brenton). The demonstration reproduces opening fragments.
- [World English Bible British Edition with Deuterocanon](https://ebible.org/eng-webbe/copyright.htm), public domain via eBible.org. Short excerpts and a note reference. Give changed text a distinct name in accordance with the publisher’s trademark notice.
- [STEP Bible](https://www.stepbible.org/), [TVTMS and TIPNR](https://github.com/STEPBible/STEPBible-Data), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). On import, name the revision and describe the fields selected, conversions, local exceptions and any corrections.
- [OpenBible.info, Bible Cross References](https://www.openbible.info/labs/cross-references/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). When imported, describe reference conversions and exclusions. Exclude the separately copyrighted ESV wording.

**Later additions.** The [SBL Greek New Testament](https://github.com/Faithlife/SBLGNT) text carries CC BY 4.0. [MorphGNT](https://github.com/morphgnt/sblgnt) parsing and lemmas carry [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The [Swete Greek Septuagint dataset](https://github.com/nathans/lxx-swete) uses [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) for data and MIT for code. Review distribution of adaptations separately. For Hebrew, use the requested [Open Scriptures wording](https://github.com/openscriptures/morphhb/blob/master/LICENSE.md) in sources.csv. Check the actual notices shipped in each pinned release before publication.
