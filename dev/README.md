# Empyreum development archive

Start with the [import study](import-kit/Empyreum-Import-Study.md). It records what we measured on 22 December 2026, where the source formats differ and what still needs testing on phones.

## Pick up the work

| To do this | Open |
| --- | --- |
| Check the current plan, task ownership and review rules | [Project overview](../README.md) · [Tasks and handoff](../TASKS.md#handoff-log) · [Agent instructions](../AGENTS.md) |
| Reproduce the English Scripture and cross-reference checks | [Import kit](import-kit/README.md) · [Pinned sources](import-kit/pins.json) · [Results](import-kit/results.json) |
| Inspect Greek, Hebrew and Latin word searches | [Sample code](import-kit/langs/words.py) · [Source versions](import-kit/langs/pins.json) · [Results](import-kit/langs/words.json) |
| Compare search performance by book and edition | [Node results](import-kit/search.json) · [Browser results](import-kit/browser.json) |
| Rebuild the earlier Daniel 3 example | [Biblical data pilot](biblical-data-pilot/README.md) · [Source register](biblical-data-pilot/sources.csv) |

After cloning the repository, run these checks from its root with Python 3.12. Both work offline using the standard library. On Windows, use `py -3.12` in place of `python3`.

```sh
python3 dev/import-kit/verify.py
python3 dev/biblical-data-pilot/pilot.py
```

The first command checks the seven archived downloads and rebuilds the English inventory and reference indexes in a temporary directory. The second creates the pilot database and spreadsheet under `dev/biblical-data-pilot/output/`. The earlier pilot leaves two references unresolved. The later import kit resolves both against complete English archives.

The [kit instructions](import-kit/README.md) explain how to fetch the optional language samples, verify their checksums and repeat the browser benchmarks. The original archives in the import kit retain their publisher notices. See the [source credits](import-kit/Empyreum-Import-Study.md#5-implementation-order-and-credits) before reusing data.

## For a new chat

> Open the Empyreum repository and read AGENTS.md, TASKS.md and dev/README.md. Check the current handoff and use the experiments as evidence when choosing the next ready task. Keep Daniel 3 as a regression case. Preserve language support and whole-edition coverage from the first build.

Keep experiments outside the published PWA. A successful probe does not approve an editorial connection or complete a production task. Store future studies with their source versions, reproduction steps and measured results. Keep credentials, private reviews, working databases and unlicensed inputs out of Git.

## Private candidate indexes

Run from the repository root after setting up the pipeline. Put the exact pinned TIPNR.txt in the private store beforehand or add `--fetch` for the first run. The OpenBible archive is already in the import kit.

```sh
cd pipeline
uv run --locked --offline python -m empyreum.discovery --store ../.local/discovery --fetch
uv run --locked --offline pytest -q tests/test_discovery.py
```

[Source pins and credits](../sources/discovery.json) include expected counts. A changed hash or a coverage mismatch fails before replacement of the previous SQLite file. Keep the database and raw STEP file private. Neither file is part of the Pages upload.

- The `candidate` table has 344,799 directed rows including 88,150 ranges. The source line, native endpoints, printed target and votes survive. Accepted here means syntactically parsed. No edition match, quotation or editorial decision follows. Inspect `issue` for format failures. Use G05 for edition reconciliation.
- The `entity` table retains 4,248 source identities including 11 marked excluded. Keep those excluded from suggestions. Look up the canonical `entity.name` and alternate `form.alias` independently. Join `form.entity` to the full native ID, then `occurrence.line` to `form.line`. The 5,590 forms have 35,279 occurrence entries. Four “etc” entries have null addresses. Never expand them by guessing. Keep mixed categories and LXX prefixes. A name or Strong’s number alone cannot merge identities.
- Keep the `provenance` records with any derived data. See the [patristic bibliography](../sources/patristics.json) for citation locators. BiblIndex is a discovery aid. Verify against the cited translation independently. Private evidence, readings and human decisions belong outside Git.

### Edition matching and private research

Run from `pipeline/` with a complete private English catalogue. These examples assume the catalogue and the private discovery inputs live in `../.local/discovery`. A separate catalogue path works for the concordance. Use the catalogue store for the queue. Never replace an existing ledger with a fresh copy.

```sh
uv run --locked --offline python -m empyreum.concordance --catalogue ../.local/discovery --store ../.local/discovery --fetch
uv run --locked --offline python -m empyreum.book_run --store ../.local/discovery --source eng-webbe --book 2MA
uv run --locked --offline pytest -q verify_concordance.py
```

The first command needs the pinned TVTMS.txt. Omit `--fetch` when it is present. The [numbering register](../sources/numbering.json) contains source credit, versions, expected inventories and OSIS to USFM book codes. Data created by [STEPBible.org](https://STEPBible.github.io/STEPBible-Data) based on work at Tyndale House Cambridge ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Cross-references from [OpenBible.info](https://www.openbible.info/labs/cross-references/). Keep the credits from `provenance` with all derivatives.

The concordance checks active snapshots and indexes private candidates. It uses chapters mentioned on either side of the 22,874 expanded STEP rules as a reason to **withhold** a proposed join, even where a conditional rule might be inapplicable. It makes no automatic conversions. Every covered address remains provisional. Numbering differences outside those rules are possible. Check the wording in context before proposing any link. The `caution` table retains original rule lines.

- Inspect `resolution` by edition and source line for the first blocking reason. The native endpoint columns are diagnostic. Only `adjacent` offers navigable candidates, indexed in both directions. Every target member links back to the original range, line and votes in `candidate`. Numeric keys are local. Use `native.snapshot` and `native.segment` for durable references.
- `coverage` distinguishes missing books from those outside OpenBible. It also counts publisher note parts, independently of public eligibility. Each edition checks 344,799 source rows. For these pins the candidate counts are 145,649 in Douay–Rheims, 59,337 in Brenton and 145,732 in WEB British. Overlapping results across editions are intentional.
- `book_run` is an independent publisher-note route for any active source and book. It does not require OpenBible coverage. The report is a private, content-addressed JSON file. Each part retains its note, method and local source. Reruns reuse the same research task until evidence changes. Inspect inherited book names separately. Span reviews, source disagreements and missing text stay unresolved.
- Use the [blind research process](research.md) with the returned task IDs. Supply the original note from the source separately, without the proposal. A proposed item includes one awaiting its critic. A missing witness is unresolved. A revision or adverse critique is challenged. Only an independent reading followed by a critic’s submit result enters the verified count. That count grants no publication permission. A revised investigation requires its own review. Keep human decisions separate.

| Book | OpenBible | WEB British publisher parts located |
| --- | --- | ---: |
| Wisdom | outside source | 7 |
| Sirach | outside source | 3 |
| Tobit | outside source | 2 |
| 1 Maccabees | outside source | 58 |
| 2 Maccabees | outside source | 26 |
| 3 and 4 Maccabees | outside source | 0 |

Douay–Rheims lacks 3 and 4 Maccabees. Brenton contains all seven books. Neither yielded located publisher parts in this sample. Zero describes coverage by these adapters alone.

### Private witness reader

Run `uv run --locked --offline python -m empyreum.review_reader --store ../.local/discovery --input ../.local/discovery/study.json` with both databases in that store. It produces a local HTML comparison and registers citation-only witnesses. See [synthetic inputs and failures](../pipeline/tests/test_review_reader.py) and the [typed input](../pipeline/empyreum/review_reader.py). The JSON document contains version 1, a checked date and entries.

A place requires a non-excluded STEP place identity, an attested occurrence and distinct hypotheses with separate citations. The supplied Scripture address must be checked by the researcher. The tool does not infer an alignment, rank the sites or import coordinates and images. A commentary requires a credited writer, translator credit or explicit uncertainty, edition, locator and qualification. An anthology also requires the compiler. No commentary text or approval fields are accepted. Keep the private JSON and generated files outside Git.

## Canon profiles and search audit

Run from the repository root against the complete three-edition import.

```sh
(cd pipeline && uv run --locked --offline python -m empyreum.profiles --store ../.local/full) > .local/coverage.json
```

The [ordered profiles](../sources/profiles.json) transcribe the book lists of the [USCCB](https://www.usccb.org/offices/new-american-bible/books-bible) and the [Orthodox Liturgical English Bible](https://oleb.bible/read/). They describe these particular tables of contents. The owner accepted these two edition-specific profiles for the online guide. A book listed in the body of one edition can have different standing in another Church. Neither table labels a biblical book as an appendix. Preserve the OLEB placement of 4 Maccabees and flag its reception for local review. Compare the [OCA account](https://www.oca.org/questions/scripture/canon-of-scripture).

The [division rules](../sources/divisions.json) associate native books with proposed entries. A row can point to part of one book or several books. No verse alignment follows from an association. Always key a native book by snapshot and code. The profile key and position identify its separate display entry. Keep the source inventory even for books outside a profile.

| Edition | Native books | Searchable text | Note addresses | Catholic entries with leads | OLEB entries with leads |
| --- | ---: | ---: | ---: | ---: | ---: |
| Douay–Rheims | 73 | 35,811 | 0 | 73/73 | 74/78 |
| Brenton | 52 | 28,615 | 1 | 46/73 | 51/78 |
| WEB British | 81 | 38,029 | 29 | 73/73 | 78/78 |

- Douay lacks separate witnesses for the Prayer of Manasseh, Greek 1 Esdras, 3 and 4 Maccabees and [Psalm 151](https://oleb.bible/read/psa/151). Its Psalter therefore counts as a partial lead. Read Baruch 6 for the Letter.
- Brenton covers the Old Testament only. Its Ezra 11 opens Nehemiah, and Susanna and Bel are separate. Compare OLEB [Susanna](https://oleb.bible/read/dag/0) and [Bel](https://oleb.bible/read/dag/13) under Daniel. Keep chapter order native.
- WEB British has two Esthers and two Daniels. Inspect the Greek forms for the additions, leaving the shorter forms searchable. Keep the 16-chapter 2ES apart from OLEB [2 Esdras](https://oleb.bible/read/ezr/1), which opens Ezra. Distinguish the separate PS2 from Psalm numbering differences.

The audit checks the two import inventories, segment identities, bodies and index counts before emitting coverage. The report lists each note-only address. A search mismatch stops the run. Retain local differences and reopen review when an edition or proposed membership changes.

## Golden Thread and editorial releases

The online graph uses the pinned published reference list and parallel groups. A directed publisher reference can be followed backwards when enabled. A parallel can be followed either way. The worker filters before expanding and ranks by step count, then penalises broad ranges and reverse citations, then breaks ties by release-scoped edge ID. Six layers and 50,000 operations bound a query. The fragment includes the release digest, both endpoint ordinals, filters and every edge ordinal. Restoration reruns the query and requires exact agreement. A modified or outdated route never falls back to an approximate result.

Run `python3 dev/check-thread.py --chromium /path/to/chromium` against the fully staged preview on port 4392. The browser checks cover opening a source, returning from the reader, reload, unavailable links, filters, identical verses and phone width. The offline single-edition downloads have no graph payload.

For editorial connections, the human decision in the private ledger and the separate rights and release decision are both necessary. In a trusted local checkout, use `empyreum.publication.prepare(db, authorised(store)[0], revision, credit=..., citation=..., terms=...)` on each current approved revision. It resolves addresses to issued text IDs and omits private evidence and decision metadata. Check the wording, public credit, citation URL and reuse terms with the editor. Never commit a review database or a provisional record.

Only after clearance, include the exact returned object in `sources/alpha/claims.json` and its revision key mapped to `publication.fingerprint(record)` in the separate `editorial.json` cleared map. Regenerate from the ledger and compare before every editorial release. Pages uses the committed release list alone, so **a private withdrawal cannot update the site automatically**. On withdrawal or revision remove the record and its clearance, add the old revision key to withdrawn, rebuild and verify deployment. An unknown endpoint, stale digest, withdrawn revision or incomplete set fails the upload. The separate guided readings below carry the accepted source notes. A commentary note never creates an inferred verse-to-verse edge.

## Reading guide and numbering trial

The [online guide](../sources/alpha/guide.json) holds a release copy of the profile and book-division data, citation-only source links, twelve accepted summaries and short runs of checked passage correspondence. [Release pins](../sources/alpha/guide-release.json) bind the guide and edition batch, plus individual witness revision identifiers. Withdraw a card by removing it and its clearance, retaining its revision in the withdrawal list, then rebuilding the cleared guide. No review questions, reported corrections or private database rows belong in these files.

One comparison row groups one or more consecutive local labels per edition. The compiler checks the revision, native order and text presence for every label. It rejects overlapping groups, gaps and unequal spans unless a group is explicit. The reader uses the active edition and book, chapter and label together. Opening one member of a divided verse shows its entire group. No fallback by offset or closest label is allowed. Unmatched passages remain readable. A manual choice carries no claim of equivalence.

| Trial | Local correspondence | Decision |
| --- | --- | --- |
| Miserere | Douay and Brenton 50:1–2 form a numbered heading. 50:3–21 correspond to WEB 51:1–19. | The WEB heading sits outside numbered running text. STEP lines 12979–12981 distinguish the title and the prayer. |
| Manna | Douay and Brenton 77:24–25 with WEB 78:24–25 | Only the two checked lines enter this comparison. |
| Divided Psalm | 113:1–8 with WEB 114:1–8, 113:9–26 with WEB 115:1–18 | Group 113:9–10 with 115:1–2 because the phrase concerning mercy and truth crosses the boundary. See STEP 16605–16612 and 16632–16649. |
| Song of the Three | Three groups across nine issued addresses | STEP 20215–20218 and 20303–20306 suggest conflicting standard addresses. Keep the checked invocations, including the reversed order of angels and heavens. Hold all three rule-based suggestions for review. |
| Exodus 16 | Three editions, 36 numbered verses each | Compare 13–14 and 15–16 in groups for the dew and Moses’ identification of the bread. |
| John 1 and 6 | Douay and WEB British | Douay 6:51–52 correspond together to WEB 6:51. Follow the shifted labels through the end of this chapter only. |

The [conditional trial](../sources/numbering-trial.json) selects the applicable traditions from the [registered STEP revision](../sources/numbering.json). The trial checks the final printed label, existence and explicitly inspected pre-verse headings. An unknown test cannot authorise a conversion. The result preserves the complete rule line, condition, STEP target, edition snapshot and issued source segment for each candidate. Of 51 investigated groups, 45 agree at verse level, two are headings, one is a grouped boundary and three require review. The comparison also includes 156 groups checked directly in the two New Testament chapters and Exodus. Reproduction instructions are in [DEVELOPING.md](../DEVELOPING.md#cross-edition-comparison-and-corrections).

### Checking the published OpenBible layer

The private reconciliation remains reproducible independently. Only the [source network projection](../contracts/README.md#source-network-v3) goes into the online sky. Follow the [build and browser checks](../DEVELOPING.md#source-cross-references). Keep the [batch totals and limits](../sources/alpha/README.md#openbible-network--26-december-2026) with any new report. To investigate a correction, match its archive digest and line number to `candidate`, look up all three `resolution` rows and inspect `caution` for each affected chapter. Recheck the complete range before proposing any exception.

### Second pass checks

The alpha command rebuilds the original private concordance as a baseline. It then adds `navigation(line, original, eligible)` for each source line. Each integer is a set of edition bits in [register](../sources/numbering.json) order. Join by archive line. The original `resolution`, `inbound` and `adjacent` tables intentionally describe only the first pass. The current reader uses the [version 3 projection](../contracts/README.md#source-network-v3).

1. Recover chapter extents from both ends of all source rows. Compare all 1,189 chapter maxima (31,103 possible numeric positions) against the standard edition. These are observations of this archive. The [navigation register](../sources/alpha/navigation.json) identifies the three exceptional extents, whole-range constraints, excluded addresses and checked changes. A different release needs another comparison.
2. Resolve each address within the exact snapshot. Check regular native labels and running text. In the Psalter, restrict STEP to the specified tradition, single numeric renumberings and supported existence, last-verse and title tests. The registered editions with numbered headings were checked against their source files. Decline competing destinations and unsupported conditions. Use individually checked one-to-one guide runs and registered exceptions separately. Withhold disputed divisions such as the first two verses of source Psalm 115.
3. For additional cautioned chapters in the other editions, use the STEP Psalm proposal or an unchanged address in a chapter with matching extent. Require at least two shared five-character word prefixes (words of four letters contribute all four), after a small stop list, and a strictly better overlap than the two neighbouring verses on each side. This heuristic can veto a proposed address. It cannot select another position, establish a translation or verify a quotation. It will miss paraphrases and may admit similar passages.
4. Walk every target member in source order. A missing or blank slot, reversed order or jump blocks that edition. Permit special groups only as part of a complete range. The stored eligibility bits gate access to the run table, including reverse membership. The upload test independently expands all runs against the issued labels and checks every source row in both endpoint files.
5. Inspect the [printed address supplement](../sources/alpha/continuations.json) separately. The independent source check used both WEB British exports. Match the zero-based book note ordinal, both origin labels, literal locator, pinned snapshot and readable destinations. Do not expand “etc.” or apply the carry-forward logic to unrelated notes. Keep the original 553-tag projection and saved Golden Thread links stable.

From the alpha store, reproduce the recovery counts in SQLite with

```sql
SELECT count(*) AS recovered,
       sum(c.origin LIKE 'Ps.%' OR c.first LIKE 'Ps.%') AS psalm_rows
FROM navigation n JOIN candidate c USING(line)
WHERE n.original=0 AND n.eligible<>0;
```

Expect 199,067 and 52,769 respectively. The recovered total includes 18 cross-book targets. Check line 122853 against Douay Psalm 67:32 and line 187613 against Jeremiah 37:12. For a negative control, DRA Psalm 108:17 contains persecution, while source Psalm 109:17 concerns cursing. The matching number would mislead. Do not convert the whole Psalter with a single offset.

Run `python3 dev/check-network.py` on the packaged preview. The browser tests exercise the alternate edition controls, numbered headings, the Miserere range in both directions, printed notes in Tobit, Wisdom and 2 Maccabees, book and chapter selection, keyboard evidence and recovery after a bad download. For the prior version use the [v1 implementation](https://github.com/mbaldwinsmith/empyreum/commit/d61e40fb4d828036a3c6b01d168eabc386c38049) and rebuild the full site together.

### Constellation checks

Run `python3 dev/check-layers.py` against the packaged preview. Select the Father, open Matthew 28:19 and follow the Holy Spirit from References. Compare Mary with Mary Magdalene. Verify that Matthew 27:56 cannot match James the son of Zebedee. The two mothers in that verse made a broad James plus Zebedee query unreliable. Check the two texts containing “bones live” and compare the different editions of the Psalter. Check attributed excerpts, contradictory filters, keyboard operation and narrow screens. Finally follow line 30650 from Numbers 3:1 to the end of Leviticus and the opening of Numbers, then inspect the incoming connection.

The producer builds the first matching clause for each search from the approved running text. The staged verifier reopens the actual packaged editions and checks every returned segment, printed label and phrase. Check changes to the [queries](../sources/alpha/layers.json) for new namesakes and missing matches before changing the layer digest. Keep individual editorial decisions separate.

### Empyrean checks

Run `python3 dev/check-empyrean.py` against the [packaged preview](../DEVELOPING.md). Use `?view=empyrean` for a direct start. The switch requires the online guide and leaves the default Cosmos and standalone readings available. The browser check exercises touch and keyboard selection, reduced motion, WebGL, software projection, blocked graphics, an interrupted address download and recovery, and automated accessibility checks. Repeat the keyboard journey with a screen reader on a real device before claiming assistive technology coverage.

The first book sky uses the issued contents list. The first expansion requests the address index. Reading a chapter loads its text. A profile can have two entries for one volume or several volumes for one entry. Draw each available native volume once at its first included occurrence. Keep the edition’s identifiers for cross-references. Check Brenton’s Ezra chapter 11 against Nehemiah and Baruch 6 against the Epistle of Jeremias in the Eastern Orthodox profile of Douay–Rheims. When one volume serves both entries, the reader uses the recorded starting chapter to identify the active entry.

All books remain in view. Longer chapter and verse lists split into consecutive groups of at most 72 local stars. Choose another group from the complete address picker. The dotted rim shows extra books or linked neighbours. Verify that the numbered evidence buttons still match the selection. The renderer reuses its label pool, disposes of replaced star, track and line buffers and limits saved camera positions to 24 inventories. Check repeated view changes on Psalms 50:3–21 and verify the original range link after descending from books again.

The Christ button opens the released search named by `centre`. Check the [layer pins](../sources/alpha/guide-release.json) when changing this key. The decorative tracks cannot be selected as citations. The profile’s order carries no claim of theological precedence.

### Fathers and Tradition import

After building the [packaged Scripture preview](../DEVELOPING.md), run these commands in `pipeline/`. Use a fresh private folder. The first command downloads about 110 MB from the registered sources. Omit `--fetch` to reproduce the build offline from those files. Keep the Node dependencies installed for the offline viewer.

```sh
uv run --locked python -m empyreum.reception --fetch --store ../.local/fathers
uv run --locked pytest -q verify_reception.py
```

From the project root, serve the packaged preview at `http://127.0.0.1:4392/empyreum/` and run `python3 dev/check-reception.py`. The browser test covers both the file and the reader. The local store contains the eight unmodified sources, `reception.sqlite`, `audit.json`, the metadata projection `reception.json` and a self-contained review copy. Rebuild in a new directory when changing a source or digest. The live CCEL XML URLs can change. A mismatched hash stops the import. Keep prior files for reproducibility.

#### Sources and scope

- [SermonIndex, Early Church Fathers · Scripture Citation Index](https://huggingface.co/datasets/sermonindex/early-church-fathers/tree/76d829ef1578526fa59c2e021d1a972ba6d53e3d) (2026). The [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) alignment supplies the address, attribution, work label and source chapter URL. Preserve the supplied names. The importer groups by address and adds a comparison against one pinned edition. It drops the quotation column. No excerpt rights are inferred from the alignment licence.
- [CCEL](https://www.ccel.org/about/copyright.html) supplies five ThML volumes, ANF I and VII and NPNF second series IX, XI and XIV. Record the hierarchy of section IDs privately. For the 34 selected links preserve section context, including a letter’s author where named. Earlier translations and later digital editing have different provenance. The reading room links out to CCEL. Some landing pages require **Next** for the first chapter.
- Four other links identify a USCCB guide, two OCA resources and a question in Aquinas. These are named reading suggestions. They supply no feast assignments or claims of liturgical consensus. See the [source register](../sources/reception.json) for URLs, revisions and digests.

#### Batch checks

The catalogue has 68,240 entries, 349 attribution labels and 18,656 address keys across 66 book codes. We count each source ID once even when a title repeats. The 20,253 distinct attribution and work pairs include missing titles. Do not count these as distinct works. The source's numeric order is zero on 659 rows. Use explicit codes and the registered aliases. Without a verified versification map the only navigation offered is a comparison of the printed address against WEB British. In particular, check Daniel 3 before drawing any conclusion. The comparison leaves 108 rows without a native label and nine at notes. Daniel 13 and 14 account for 79 of the 117 exceptions. Source chapter links remain available.

Independent review found “as quoted” in the attribution field of 8,086 rows. The remaining labels may also refer to compilations or disputed works. Inspect #27944 (Ephesus through Aquinas), #76 (a writer describing another group’s beliefs) and #2402 (an intermediary in the work field). Compare John 1:1 in the index and in the continuous homily. An index entry cannot settle authorship or establish what someone affirmed. Two work fields, #45943 and #54152, continue the prose of a quotation. Both fields are withheld and appear as unconfirmed alongside 640 blank work fields. The test checks for leakage from both. The council section for Ephesus retains Cyril’s letter and the following twelve anathemas as separate locators.

Run the independent reconciliation on the actual edition and source files for every revision. Review the audit’s exception IDs, first and last entries, named transmissions, all council locators and the copyright notices. Compare the 38 destinations manually when sources change. Never transfer an earlier editorial decision to a changed digest. The public reader loads the [accepted projection](../sources/alpha/reception-release.json) on demand. Use `?sources=local` to test the private attachment separately. No approval record is created by attachment. H13 covers only the named metadata release. Future extracts, new doctrinal assertions and specific liturgical uses each require separate review.

#### Exploring the catalogue in Cosmos

H14 uses the H13 metadata projection unchanged. The layers and **Show in sky** require the published digest in the packaged page. Both views use the same verified data as the catalogue. A local attachment cannot activate these layers. Loading a different layer during retrieval cancels the pending display. A failed digest check leaves the list empty and offers a retry.

- **Citations** groups by the exact attribution label, then by the registered book code, chapter and verse. An exact verse query reverses this ordering. Across 68,240 rows there are 56,967 distinct pairs. Keep the individual IDs, works, links and correction actions under each line. A label can include a compiler, a collective or a disputed name. The address is the source's own locator even if no reader jump is available.
- **Reading room** groups 38 source links by their nine supplied collection names. An edge denotes membership. A council section and a creed can link to the same underlying document without turning into a new theological assertion.
- With one filtered result, the current page of neighbours spreads around it, retaining depth derived from the source ID. With several results, the usual Cosmos layout applies. The list and renderer use the same eight connections per page. Long labels can be shortened on the canvas. Inspect the full wording in the list or evidence panel.

Run `python3 check.py` for the model tests and the full projection count. After packaging and serving the alpha on port 4392 run `python3 dev/check-source-sky.py`. Check [John 1:1](https://mbaldwinsmith.github.io/empyreum/?view=citations&q=John%201%3A1), [the councils](https://mbaldwinsmith.github.io/empyreum/?view=documents&q=Councils), Daniel 13:1, #45943 and #27944. The browser test covers star and list selection, a correction preview, bidirectional paging, the text fallback, retry, local isolation and the return journey. New searches stay in the tab and do not update the incoming URL.

### History and full-text review

The [selection register](../sources/history.json) limits this experiment to 29 named series and 16 volumes of the Nicene and Post-Nicene Fathers. Use the historical English translations in the [Writings Database](https://github.com/HistoricalChristianFaith/Writings-Database/tree/918777ebb8ab0973235d00d163488bc853e161d0). The repository describes its works as public domain and also holds recent machine translations. Its general statement alone cannot settle rights for a digital edition. Do not import the whole archive. Use CCEL ThML as a comparison witness only. These are two digital witnesses to the same edition, so matching them cannot independently establish authorship.

After building the Scripture alpha and installing the locked web dependencies, run from the repository root with network access for the two download steps. Keep all downloaded files and review artefacts under the ignored directory.

```sh
mkdir -p .local/history
curl --fail --location https://codeload.github.com/HistoricalChristianFaith/Writings-Database/zip/918777ebb8ab0973235d00d163488bc853e161d0 -o .local/history/writings.zip
for v in 101 102 103 104 106 107 108 109 110 111 112 113 114 207 208 212
do
  curl --fail --location "https://ccel.org/ccel/s/schaff/npnf$v.xml" -o ".local/history/npnf$v.xml"
done
(cd pipeline && uv run --locked python -m empyreum.history)
python3 dev/history-review.py
```

The importer checks the archive revision, combined path and digest inventory, comparison volume digests and WEB British index. It stores decisions and match scores in history.sqlite and the [review projection](../contracts/README.md#history-review-v1) in review.json. The wrapper checks the [pin](../web/src/history-pin.json) before creating Empyreum-History.html. A changed digest requires investigation and new review. Never copy these files into the public build.

- Extract text from articles, remove heading duplicates, superscript note markers, note sections and four opening bibliographies. Normalise whitespace and preserve paragraph order. Historical editorial headings and summaries may remain. Count an abridged Psalm as a selection. Count the 83 books of four longer works as component books.
- Compare overlapping sequences of seven English words with the expected volume, excluding note bodies. Ignore ambiguous sequences shared across sections. Require an opening and closing match within the outer 100 sequences and at least 90% overlap in both directions to three decimal places. Limit repeated phrases to their frequency in the witness. A match is a screening result. It cannot prove a complete or error-free text.
- Of 1,073 files, 38 diverged, four were outside the numbered series, three further lectures require attribution review and one lacked a comparable section. The other 1,027 appear in the private reader. Of 536 recognised opening addresses, 272 agree with the structured comparison index and 256 have only a printed heading. Eight conflicts have no jump. Neither Psalm numbering nor unprinted ranges are inferred.
- The timeline shows opening years for seven councils. Four sermon series have proposed dates covering 186 texts. Other dates remain unknown here. The [H16 decision](../sources/alpha/README.md#history-and-patristic-texts) covers this exact batch. The earlier H13 decision covers discovery metadata only.

Serve the packaged reader on port 4392 with `npm run preview --prefix web -- --port 4392`. Run `python3 dev/check-history.py --chromium /path/to/chromium` separately. Test offline search, chapter navigation, disputed headings, damaged files, removal, keyboard use, narrow screens and returning to John 1:1. The app verifies the JSON before parsing, never executes the supplied HTML and retains the collection only in the open tab. The standalone file is executable HTML. Open only a trusted copy.


The public reader opens with `?history`. For the local attachment test use `?history=local`. The approved archive in `sources/alpha` is the only input to public packaging for this collection. Compare its uncompressed bytes with the local projection before proposing a new revision. Each new revision needs a new decision. Run the History journey on the staged build with the original review file present. Check that the first page makes no History requests, a verse search needs only the directory and opening a single text avoids a collection download. Corrupt each response in turn and verify recovery.

### Full writings in Cosmos

The Writings layer uses the approved H16 directory. A search by author or title groups results by collection, including dated and undated parts of the same series. An exact opening address reverses the selection to a single Scripture star with writing neighbours. Only the current eight neighbours are drawn. The number in the list is local to the page. Selecting an edge or a neighbour opens the same text reader as History. A collection edge means membership. An address edge means the heading starts there. Neither implies doctrinal agreement. This layer never joins similar titles to the separate citation index.

Run the web tests to check all 1,027 units and reverse every released address. With the packaged build served on port 4392, run `python3 dev/check-writings.py --chromium /path/to/chromium`. This journey needs the local supplement below. It covers touch, pointer, keyboard, missing WebGL, failure and retry, selection on a later page, reader return and both review tabs.

### Early writings and calendar review

The [selection register](../sources/apostolic.json) pins 42 transcription files and three comparison volumes. The review file is the portable copy. Keep it outside the repository and build artefacts. The review route `?year` reads only the verified JSON inside the supplied HTML. It does not execute the wrapper. Removing the file or reloading clears the review.

To resume on another device, restore the private inputs with the command below. It rejects changed data and preserves differing local work. With the Scripture alpha packaged, the historical archive downloaded as in the [History procedure](#history-and-full-text-review), and dependencies installed, reproduce the comparison and wrapper from the root.

```sh
python3 dev/restore-review.py /path/to/Empyreum-Review.html
for v in 01 02 07
do
  curl --fail --location "https://ccel.org/ccel/s/schaff/anf$v.xml" -o ".local/history/anf$v.xml"
done
(cd pipeline && uv run --locked python -m empyreum.observances)
python3 dev/history-review.py --supplement
```

**H18 and H19.** The 18 entries include seven Ignatian letters in the shorter form printed in ANF, two martyrdom accounts, Papias fragments and three component books of the Shepherd. The other entries are First Clement, Diognetus, Polycarp to the Philippians, Barnabas and the Didache. The archive identifies its works as public domain. The private selection uses historical English translations from Ante-Nicene Fathers I, II and VII. CCEL contributes a comparison only. Retain edition credits and linked transcriptions in any proposed release. Source agreement does not prove completeness or secure the rights to later material.

The Ignatian files interleave parallel versions. Check each retained paragraph against the corresponding first column, including the opening. Ephesians XX has two successive captions. The Magnesians greeting uses an alternate spelling of the river name, normalised for this check alone. Exclude the longer and separate Syriac versions. Compare against the body of the Didache without appended editorial elucidations. Preserve the original archive, including every excluded reading. The screen requires 90% two-way overlap for each item. No date, authentic authorship or Scripture connection is inferred.

**I05–I08.** The preview covers selected services on the published 2026 dates for the USCCB and Orthodox Church in America. It gives references and WEB British study links only. Compare the long and shorter Gospel choices, the two Nativity services on the same day and the two Easter dates. A date outside the selection has no entry. Opening a reading within Empyreum exposes the return button for the same date and service. The standalone file opens Scripture in a separate tab. No liturgical texts, full calendar, annual extrapolation or permissions for other uses are implied. Record the H19 and I08 decisions independently against the [review digest](../web/src/supplement-pin.json).

### 27 December 2026 decisions

The owner approved H19 for the 18 ANF entries and I08 separately for the five 2026 services and study references in revision c13d353e18b9b9031abf3ef034ef2dea8aee9e9b9172c2b0e3df119c86405b24. After restore-review.py run `python dev/project-approved.py` to reproduce the public projection. Retain credits and links. New dates, interpretations, additional editions and claims about authorship require separate review. The original file and comparison scores remain private.

### Private witness screening

Run `python dev/screen.py --phrase "breaking of bread"` for a paragraph-level candidate stream. Run `python dev/screen.py --db .local/native/words.sqlite --word WITNESS BOOK ADDRESS FORM` with the exact local source keys for token evidence. Redirect only to private storage. The tool preserves repeated words and original context. Changing the evidence changes the candidate revision. Independent readers must check each claim and its counterreading before submitting a decision to the editorial ledger.

Calendar arithmetic in web/src/calendar.ts covers civil conversions for 1900–2999. The [US Naval Observatory](https://aa.usno.navy.mil/faq/easter) describes Western Easter and [Revised Julian leap rules](https://www.timeanddate.com/calendar/revised-julian-calendar.html) differ from the Gregorian rules. Use a separate Paschal basis. Dates alone never assign services, colours or texts.
