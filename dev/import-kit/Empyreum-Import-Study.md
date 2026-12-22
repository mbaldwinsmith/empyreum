# Empyreum · Scripture import and word search

**Engineering study · 22 December 2026**  
[Master plan](https://docs.google.com/document/d/17Mz28lCuCH7PkU9OHBsI3gcFUKG6YoKA8P7OHJQ6ruw/edit) · [Implementation tasks](https://github.com/mbaldwinsmith/empyreum/blob/main/TASKS.md#l-word-search-and-links)

## Decision

Build the complete private catalogue first. Let the reader fetch a chapter, its nearby links and the word data it needs. A user can start with a passage, a printed word or an attested dictionary form. Every result must return to a particular occurrence in a named edition.

The local experiment read all three English Scripture downloads in two formats, indexed their verse text, parsed the OpenBible reference file and tested selected original-language data. The production importer, editorial decisions, application and offline packs remain to be built. The measurements below refer to the archived inputs in the companion kit.

## 1. What the files contain

| eBible edition | USFM files | Files with verse markers | Verse starts | Footnotes | Explicit cross-reference blocks | USFX reference tags, all contexts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Douay–Rheims 1899 | 73 | 73 | 35,811 | 0 | 0 | 0 |
| Brenton 1851 | 59 | 52 | 28,616 | 2,600 | 150 | 2 |
| WEB British with Deuterocanon | 83 | 81 | 38,058 | 1,956 | 363 | 597 |

All **102,485** verse starts agreed in sequence by embedded book ID, chapter and printed label between USFM and [USFX](https://ebible.org/usfx/). This checks structural agreement between two publisher exports. They have common ancestry. It cannot establish that every character, note or manuscript reading is correct. File counts describe publisher packaging. They do not determine anyone’s canon.

**Adapter choice.** Retain both archives. Stream USFX with an XML parser for explicit verse boundaries, nested notes and available targets. Independently scan USFM markers for reconciliation. With Python 3.12 and [USFM Grammar](https://pypi.org/project/usfm-grammar/) 3.3.0, 192 of 215 files converted to USJ without parser diagnostics and retained the ordered verse labels. The other 23 raised diagnostics, 21 Brenton files including auxiliary material and WEB Psalms and Habakkuk. Inspect each discrepancy. Never silently discard a book or accept an error-tolerant conversion without comparison. USFX and USJ are distinct formats.

**Preservation tests**

- Brenton has 90 numeric book/chapter/verse keys shared by multiple rows. Genesis 31:50 and 50a both carry GEN.31.50. There were no duplicate full local labels within a book and chapter. Preserve alphabetic suffixes, verse bridges, order and an internal identifier. Keep auxiliary files, including Brenton’s Jeremiah comparison table.
- Numbered titles matter. Excluding every descriptive heading lost 75 Brenton verse texts in the first experiment. Restrict the exclusion to headings outside verse boundaries. Psalm 3:1 tests the correction.
- Thirty markers yielded no running text in this projection. Brenton Proverbs 30:1 redirects readers to chapter 24 in a note. WEB has 29 such rows, including the Sirach 11:15–16 bridge. Keep their addresses and notes. Search should explain omitted or relocated material.
- WEB has both DAN and DAG. WEB DAN 3:24 and DAG 3:24 describe different moments. For the invocation of angels the checked labels are Douay DAN 3:58, Brenton DAG 3:59 and WEB DAG 3:60. The alignment is a proposal. Do not derive a fixed offset.

## 2. Build links in two passes

1. Save the exact bytes, source, revision, retrieval details, terms, notices and checksum. Inventory archive members before parsing. Import each book transactionally into a staging snapshot. Preserve the original payload, headings, poetry, lexical markup, notes and note anchors separately. A note can attach outside a verse.
2. Resolve references against the completed inventories. Record original wording, edition, reference system, source and destination spans, extraction method, evidence location and uncertainty. Keep ambiguous, missing and partially interpreted references available for review. Reconcile every change against the last good snapshot.
3. Use separate relation types for editorial reference, quotation, liturgical use, parallel passage, shared lemma and translation alignment. A reverse index answers “what points here?” without changing the claim. A human reviewer can approve a documented text batch and decide interpretive claims individually.

**Worked example.** The [WEB note on 2 Maccabees 7:6](https://ebible.org/eng-webbe/2MA07.htm) tags Deuteronomy 31:21. Its remaining text gives 32:36. A conservative same-note rule recovers the second book name. The SQLite probe resolved both targets and returned to the original verse from either one. Preserve a separate evidence method for the inferred target. Neither match alone establishes a direct quotation.

Of 597 WEB tags, 441 occur in cross-reference blocks, 115 in footnotes and 41 elsewhere. Two in notes lack an active verse. Of the 554 verse-anchored note tags, a narrow parser recovered 77 printed ranges and retained 477 as tagged starts. A further three references used inherited book names. These 557 candidates establish addressability in this sample. A human still needs to check context, ambiguous punctuation and omitted range ends.

Brenton’s 150 cross-reference blocks have no structured target IDs in this export. Its two reference tags occur elsewhere. Genesis 1:27 uses a printed abbreviation for Matthew 19:4. The target exists in WEB, outside Brenton’s inventory. Build a cited alias table per edition. Queue difficult strings, including multiple references and older punctuation. Douay’s English archive supplies no explicit link blocks. A missing block says nothing about the existence of a biblical connection.

### Wider reference datasets

[OpenBible.info](https://www.openbible.info/labs/cross-references/) supplies tab-separated source, target or range, and votes. Its 21 December snapshot contained **344,799 distinct directed pairs** over 66 book codes, with 88,150 ranges. Of these, 655 cross chapters, including 18 across books. Preserve 2,127 zero and 1,166 negative votes as source metadata. Votes do not establish theological authority. Do not apply a same-number join to another edition. Report gaps separately for the Deuterocanon and additional Orthodox books.

For each original edge store one source row, its direction and ordered target endpoints. Add a reverse entry in each chapter the span touches. Filter by containment at lookup. The experiment checked every crossing interval. The file’s own progression gave 1,189 ordered chapters. Production should use a declared source reference system and validate endpoint existence, including verse numbering changes.

[STEP Bible](https://github.com/STEPBible/STEPBible-Data) TVTMS contains documentation, condensed tables and an expanded section with source, standard reference, action and tests. Parse sections explicitly and preserve conditions. TIPNR has separate person, place and other records, aliases and rich prose. Extract structured identifiers and provenance separately. This study inspected those formats and pinned them. It did not validate every STEP rule or import biographies.

## 3. Word search belongs in the first schema

| Witness tested | Machine-readable content | Safe first capability |
| --- | --- | --- |
| Open Scriptures Hebrew Bible, Genesis | OSIS word IDs, Hebrew pointing, component boundaries, lemma codes and grammatical tags | Exact and unpointed lookup, plus supplied analyses. Keep prefixes and variants distinct. |
| Swete Greek Septuagint, Genesis | Reference plus token on each line | Surface search and occurrence links. This file supplies no lemma column. |
| MorphGNT and SBL Greek NT, John | Seven fields including form, normalisation, parsing and lemma | Exact, relaxed and lemma lookup. Preserve punctuation separately. |
| Clementine Vulgate, John 1:1–3 | SWORD zText compressed book blocks, verse offsets, OSIS markup and Vulg numbering | Latin forms and occurrence links. Use a maintained SWORD reader in production. Verify Latin lemmas separately. |

The sample processed 20,612 direct Hebrew word nodes, 32,275 Swete token rows, 15,438 MorphGNT John tokens and 33 Latin words. Sample counts do not establish complete coverage. The Hebrew probe excludes nested variant readings. The Latin probe reads a named opening passage only.

**Tests that passed.** An unpointed בראשית query located the pointed, prefix-segmented Hebrew opening. A relaxed ἀρχή query found Swete’s uppercase spelling. In John, exact NFC λόγος returned 17 tokens. Its supplied lemma returned 40. The three instances of λόγος and three of Verbum in John 1:1 produce nine possible pairs. A synthetic alignment selected one occurrence, supported reverse lookup and produced zero approved claims.

**Reader behaviour.** Offer exact spelling, optional relaxed spelling and, where available, dictionary form. Display the match reason. Preserve accents, vowel points and original text on screen. Use language-aware keys for final sigma, Hebrew signs and optional Latin æ/ae, i/j and u/v variants. Test these policies separately. Folding can merge distinct words. Use language tags, right-to-left layout and bidirectional isolation. Return focus to the exact occurrence.

| Record | Required information |
| --- | --- |
| Edition and snapshot | Source, revision, rights by layer, checksum, language, script, direction, book inventory and numbering system |
| Segment | Stable ID, snapshot, book, original chapter and verse labels, order, text runs, structural roles and source location |
| Occurrence | Stable ID, segment revision, native word ID if present, ordinal, original text span, tokenisation version and components |
| Analysis | Occurrence, source-qualified lexeme, language, grammatical analysis, alternative readings and evidence |
| Relationship | Ordered endpoint spans, direction, type, evidence, revision, review state and withdrawal record |
| Search posting | Edition, mode, versioned lookup key and ordered occurrence IDs. A build-local integer can compress an ID but must never become a permanent URL. |

Link words to their other occurrences through a shared index. Avoid creating a graph edge for every possible pair. Explicit translation links can span many words on either side. Shared spelling, Strong’s IDs, similar meaning or a parallel verse can suggest candidates. Each cross-language assertion needs its own evidence. If a tokenisation change invalidates an anchor, retain the old record and reopen the review.

## 4. PWA performance

The test used compact UTF-8 JSON and gzip level 6. Chapter data includes the book, chapter, printed labels and running text. Notes, formatting, credits, headers, graphics, lexicons and application code cost extra.

| Edition | Median chapter | 95th percentile | All chapter files | MiniSearch whole index | All book indexes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Douay–Rheims | 1,471 B | 2,780 B | 2.06 MB | 2.25 MB | 2.16 MB |
| Brenton | 1,444 B | 2,816 B | 1.69 MB | 1.85 MB | 1.77 MB |
| WEB British | 1,488 B | 2,963 B | 2.22 MB | 2.40 MB | 2.29 MB |

The private OpenBible graph used integer address IDs and source row numbers. Each chapter’s combined forward and reverse lists took a median **4,019 bytes**, a 95th percentile of 10,841 bytes and a maximum of 32,315 bytes compressed. All lists totalled 5.76 MB plus a 93,886-byte address dictionary. These are candidate data sizes. The public graph must be generated only from permitted, approved records.

| Chromium Web Worker | Genesis index load | Whole edition index load | Whole edition query p95 |
| --- | ---: | ---: | ---: |
| Douay–Rheims | 39.5 ms | 315.3 ms | 3.9 ms |
| Brenton | 32.7 ms | 303.6 ms | 5.2 ms |
| WEB British | 26.4 ms | 406.1 ms | 5.3 ms |

Median of three fresh workers per index in headless Chromium 158 on a development host. Each worker ran 100 local [MiniSearch](https://lucaong.github.io/minisearch/) 7.2.0 queries cycling ten terms or combinations. The load timer covers index deserialisation after fetching the string. Network, rendering, phone performance, memory pressure and multilingual morphology indexes were not measured. These results favour lazy loading and reusing a worker.

- **Open a passage** using a small versioned manifest and direct reference lookup. Fetch its chapter and local links. Keep 3D, language tools and whole-edition search off the opening path.
- **Search locally** with book indexes on demand. For global search, use a compact term-to-book directory or load an optional complete pack. Report incomplete coverage while shards are missing. Test phrase order against actual tokens. Douay returned 118 matches for both words in “have mercy”, only 74 containing the literal phrase.
- **Explore a word** by loading indexed occurrence IDs, paging results and rendering only visible neighbours. Load annotations independently of the reading text. Benchmark memory and cache behaviour on actual phones before setting budgets.
- **Go offline** using a service worker and Cache Storage for immutable files. Keep preferences and bookmarks separately in IndexedDB. Offer explicit downloads with sizes and credits. Verify a new manifest before switching. Recover from interrupted downloads, [storage limits and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria). Distinguish missing packs, missing sources and absent links.

## 5. Implementation order and credits

Start A01, A02, A03 and B01 in parallel. Establish stable IDs and word spans in A04. Run the paired English imports and L01–L06 alongside each other. Reconcile each permitted source against its own inventory. Require C09 human decisions before public exports. Test search, an unrelated route, a catalogue without Daniel, a withdrawn word alignment and recovery after an offline update.

The companion kit includes untouched eBible archives for [Douay–Rheims 1899](https://ebible.org/bible/details.php?id=engDRA), [Sir Lancelot Charles Lee Brenton’s English Septuagint](https://ebible.org/bible/details.php?id=eng-Brenton) and [World English Bible British Edition with Deuterocanon](https://ebible.org/eng-webbe/copyright.htm). The publisher identifies these texts as public domain. Respect the WEB naming request for altered texts. The kit includes the unmodified OpenBible.info Bible Cross References download under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The measurements and index structures are local transformations. No ESV verse text is bundled.

Additional sources are referenced by checksum. Credit [STEP Bible](https://www.stepbible.org/) under CC BY 4.0. Original work of the [Open Scriptures Hebrew Bible Project](https://github.com/openscriptures/morphhb) includes CC BY 4.0 annotations over the public-domain WLC text. Credit H. B. Swete and the [Greek data contributors](https://github.com/nathans/lxx-swete) under the stated [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) data terms. Credit the [SBL Greek New Testament](https://github.com/Faithlife/SBLGNT), edited by Michael W. Holmes, copyright 2010 Society of Biblical Literature and Logos Bible Software. Check the exact text revision separately from James K. Tauber, ed., [MorphGNT SBLGNT Edition](https://github.com/morphgnt/sblgnt), version 6.12, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) analysis. Credit the Clementine Vulgate Project via [CrossWire VulgClementine](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=VulgClementine), public domain. Recheck all applicable notices before distributing derived packs.
