# Empyreum · Implementation plan

[Project vision](README.md) · [First working journey](#e-cosmos-and-the-first-working-journey) · [Release checks](#k-release-and-recovery) · [Find ready work](#find-ready-work) · [Handoff log](#handoff-log)

**Start here.** Read the [development guide](DEVELOPING.md), then check the [handoff log](#handoff-log) and [ready tasks](#find-ready-work). Start with I09 and I10 for journeys across views. Keep jurisdiction, calendar basis and rite explicit. The H16 release covers the exact patristic selection and its historical context only. G07 remains a separate human review of identities and evidence. Extend alignment coverage in small, independently checked groups. The separate C09 and F09 decisions remain open.

**Starting point.** The [research archive](dev/README.md) contains the original SQLite pilot, source snapshots and independent measurements. The pilot recorded nine proposed matches and two unresolved note targets. The later research kit traced both references. The [private import checks](DEVELOPING.md#import-and-check-the-private-catalogue) now reproduce these results. Human decisions remain open.

**Import scope.** Run one data-driven pipeline across every book of Douay–Rheims, Brenton and WEB British with Deuterocanon. Index the full text, local references, aliases, structural links and supplied cross-references from the outset. Keep source text, proposed links and approved interpretations distinct. A passage must work with no links, no parallel edition and no curated trail.

**First release.** Start [word search and links](#l-word-search-and-links) alongside Scripture import. Include Hebrew, both Greek testaments and Latin from the first reader. Make the approved Douay–Rheims and Brenton collections searchable. Use the complete WEB British import for comparison and validation. A reader can start with the Benedicite, follow the angels through two editions of Daniel, inspect how the song is prayed, return to the same line and share the journey. The map, plain list and quiet reader all work.

**Feature-complete v1.** Add named canon profiles, wider comparative study and all six [views](README.md#2-ways-to-explore). Each view must support a real, reviewed journey. The first collections of patristic texts, calendars and recordings can be small. Publish their limits. A reader must be able to tell a missing source from a missing connection.

## Progress at a glance

The last checkbox of each section is its acceptance test. Follow the dependency IDs on individual tasks. An entire section need not finish before another begins.

| Work | What someone can inspect when it passes | Check |
| --- | --- | --- |
| [A · Foundations](#a-foundations) | A clean checkout runs the same example locally and in CI | A08 |
| [B · Scripture](#b-scripture) | Every book in three editions is accounted for and searchable | B14 |
| [L · Word search](#l-word-search-and-links) | Greek, Hebrew and Latin occurrences open in context with evidence | L06 |
| [C · Review](#c-review-and-publication) | A reviewer can approve a source and withdraw it again | C10 |
| [D · Reader](#d-the-text-reader) | A keyboard user can open any indexed passage and return | D10 |
| [E · First release](#e-cosmos-and-the-first-working-journey) | The same journey works in the sky and in quiet reading | E10 |
| [F · Wider Bible](#f-the-wider-bible) | Books, editions, missing passages and alternate numbers are intelligible | F10 |
| [G · Connections](#g-people-places-and-references) | Names and references lead to evidence, including disputed cases | G09 |
| [H · Tradition](#h-the-fathers-and-golden-thread) | A reader can follow a Eucharistic thread and challenge a claim | H10, H13, H14, H16 |
| [I · Further views](#i-rings-history-and-the-church-year) | A passage survives a change of layout, historical period or rite | I10 |
| [J · Study and access](#j-languages-audio-and-offline-reading) | Original words, a recording and a saved journey work together | J10 |
| [K · Release](#k-release-and-recovery) | A verified public build can be reproduced and rolled back | K10 |

## How to work from this file

1. **Choose one outcome.** Read the current README, local repository instructions and relevant tests. Check the working tree and any open work on the same files. `start` means independent. Otherwise every ID in the first code span must be checked. Prefer work that unblocks the most downstream tasks. Finish the smallest useful change first.
2. **Claim it.** Add a short entry under [Handoff log](#handoff-log) with ID, owner, state and files. Use `active` or `blocked`. Replace the initial Available entry when work begins. Work in separate branches or worktrees for independent changes. Agree shared formats before parallel changes. One integrator reconciles checkbox edits after merging.
3. **Make it observable.** Add a failing example or a reproducible manual check. Implement the smallest fix, run the focused check and the existing regression suite, then try the nearest reader journey. For research, supply the exact source, the claim and a counterexample or reason for uncertainty.
4. **Close with evidence.** Tick a box only when its result is present on the integration branch and verified. Record the command and result, test or review reference, any limitation and the next unblocked ID. Use the PR or commit as the durable record. Never commit private review notes, access tokens, restricted source files or personal details.
5. **Handle new discoveries.** If a task is too broad, add smaller IDs with explicit dependencies and make the parent depend on them. Preserve existing IDs. For a failed check, add a regression case, repair the earliest faulty step and rerun affected journeys. Reopen invalidated checks. If a source or person is unavailable, record what would unblock the task and continue elsewhere.

**Human** marks an actual editorial or reader decision. An agent may prepare the evidence, record an authorised decision and implement feedback. It cannot mark its own work as human-approved. Synthetic test records can exercise approval paths locally. Keep them outside every public export.

**Working in parallel**

| When this is ready | Work that can proceed independently | Rejoin at |
| --- | --- | --- |
| A01–A03 and B01 | Passage contract, archive inventory, parser fixtures and CI | B06 for real text, D01 for local UI |
| B01 and A04 | Language adapters and word contracts alongside the English importer | L06 and C09 for the first release |
| A05–A06 and C01 | Reader state, graph positions and evidence controls | E05 for the first selectable star |
| B07 and C06 | Prepare the human review packet while engineering works on local examples | D09 for reviewed data |
| B11 | Resolve references and prepare canon profiles independently of liturgical review | G08 for live relationships |
| E08 | Prepare performance, attribution and rollback checks while readers try the pilot | K05 for the combined build |

These are useful branch points. Each task’s listed prerequisites still apply. Share a versioned example file between workstreams and give one owner responsibility for changing its schema.

**Prompt for a returning agent**

> Read README.md and TASKS.md. Check the handoff log, repository state and applicable instructions. Pick the earliest ready task that unlocks a reader-visible result. Tell me its ID and acceptance check. Implement it, test it and update the log. Preserve other work. If blocked, identify an independent ready task. Do not infer permission to publish, spend money or approve content from an unchecked task.

## A. Foundations

The first bottleneck is agreement on what a passage, a reference and an approval mean. Agree the shared format using short examples from several books.

- [x] **A01** `start` Write independent acceptance cases in `tests/fixtures/`: the [nine Daniel mappings](README.md#5-how-to-keep-connections-trustworthy), a Psalm, a deuterocanonical passage, a Gospel and an unfamiliar book with no links. Include a split verse and variant book codes. Keep expected answers outside production data.
- [x] **A02** `start` Create a minimal Vite app with strict TypeScript in `web/`. Commit the npm lockfile, pin the runtime and document local commands. A clean install can build and serve a titled HTML page under `/empyreum/`.
- [x] **A03** `start` Set up `pipeline/` with Python, uv, SQLite and pytest. Commit the lockfile, pin the interpreter and ignore local inputs, review data and generated builds. Run one database test without network access.
- [x] **A04** `A01` Specify stable IDs for edition, local segment, passage, word occurrence, ordered token span, language-specific lexeme, entity, evidence and assertion revision in `contracts/`. Model a word with several analyses, a phrase translating one word, a split verse and two separate witnesses for one claim. An ID survives a corrected label.
- [x] **A05** `A03 A04` Define Pydantic export models and generate versioned JSON Schema. Commit minimal valid and invalid examples. Fail on unknown versions, missing source IDs and private fields in a public record.
- [x] **A06** `A02 A05` Derive TypeScript types and validate incoming JSON at runtime. The reader accepts the valid fixture and explains why the bad one failed. Cover both with Vitest.
- [x] **A07** `A02 A03` Add a single documented local check command and a GitHub Actions check for pull requests. Run the Python suite, type checks, web tests and build. No publishing credentials or paid services are needed.
- [x] **A08** `A06 A07` **Check.** Rebuild from a clean checkout. Deliberately change a field in a temporary copy and prove CI catches the mismatch. Restore it and record a passing run.

## B. Scripture

The first production run reads all registered books. A small fixture or a book filter is useful for debugging. Neither can satisfy B14. Keep acquisition separate from parsing so a broken download cannot stop reader development.

- [x] **B01** `start` Register paired USFM and USFX files for `engDRA`, `eng-Brenton` and `eng-webbe` in `sources/`. Include archive location, format, version, scope, permitted uses, credit, terms and modification history. Support another edition in the same format through a new data record alone. See the [register](README.md#4-datasets-and-editions).
- [x] **B02** `A03 B01` Implement explicit download and local-file import modes. Record retrieval metadata, archive checksum and parser version. Preserve prior snapshots. Test interrupted downloads, changed bytes and a repeat import.
- [x] **B03** `A03 A04 B01` Create SQLite migrations for sources, snapshots, books, segments, passages and ordered alignment spans. Enforce foreign keys and uniqueness within an edition snapshot. Round-trip a split verse without losing its local order.
- [x] **B04** `A03 A01` Parse USFM into USJ and stream eBible USFX into the same model. Reconcile ordered local labels, note anchors and text independently. Keep diagnostics. Quarantine unexplained divergences. Test Brenton’s 50 and 50a at Genesis 31, numbered Psalm titles and note-only rows. Test paragraph breaks, poetry, headings, split labels, footnotes and cross-references across different book types. Preserve unfamiliar markers with diagnostics. Never mix note text into verse text.
- [x] **B05** `B02` Inventory every archive member before parsing. Classify Scripture, front matter, auxiliaries, duplicates and unknowns using embedded IDs and source metadata. Distinguish Greek and Hebrew forms. Save this independent inventory as the denominator for coverage.
- [x] **B06** `B03 B04 B05` Implement streamed, transactional import by book. Default to all registered editions and all books. Store original labels, local sequence and provenance. Roll back a malformed book without losing completed books or replacing the previous good snapshot.
- [x] **B07** `B06` Load proposed alignments through the generic span model. Keep source-specific rules and exceptions in versioned, cited data. Verify all nine Daniel matches and the split verse. Remove the mappings and confirm local text still works without invented equivalents.
- [x] **B08** `B03 B04` Extract all notes and cross-references into separate records with source locations, direction, ranges and inherited book names. Generate book, chapter, verse and sequence links from local order. Read structured targets and surrounding prose. Keep range ends, inherited book names and raw evidence. Preserve unresolved references for a second pass.
- [x] **B09** `B06 B08` Run a second pass on test data after all test books are present. Resolve unique local targets, preserve ambiguous and absent ones, and use the [2 Maccabees 7:6 note](https://ebible.org/eng-webbe/2MA07.htm) to check two distinct Deuteronomy targets. A note alone cannot establish a quotation.
- [x] **B10** `A05 B07 B09` Exercise the normal import command with a small offline dataset in CI. Add a previously unseen same-format edition by configuration, change IDs, remove every Daniel record and rebuild. Assert the remaining texts, graph edges and credits still work. Fail on hidden dependencies on fixture paths or IDs.
- [x] **B11** `B06 B08` Run all three complete archives through the shared pipeline. Reconcile every file with B05 and every Scripture marker with stored text or an explained exception. Report per-edition and per-book counts for chapters, segments, notes, missing content and parse errors. Quarantine failures and continue processing the rest.
- [x] **B12** `B11 B09` Resolve supplied references across the full inventory. Index local addresses, normalised aliases, full text and both directions of every candidate edge in the private database. Retain display text, evidence and unresolved targets. Verify indexed segment IDs exactly match the searchable source records in every book.
- [x] **B13** `B12` Compare a clean rebuild with a repeat run and a simulated changed book. Reuse unchanged inputs. Recompute affected incoming links, indexes and matches. List changed records for renewed review. Deleted records must leave no stale hits. Incremental output must agree with a clean rebuild of the changed inputs.
- [x] **B14** `B10 B13` **Check.** Rebuild all three editions from pinned archives offline. Test reference lookup and a text hit from every book, including the first and last readable segments. Reconcile counts, exceptions and credits. Fail on any missing Scripture book, unexplained loss or partial run. Report coverage, elapsed time, peak memory and index size for clean and incremental builds. Record import, search and editorial coverage separately.

## L. Word search and links

Begin this work alongside B. Language support belongs in the first contracts, importers and reader. J adds depth and offline access. Record coverage for each edition, including which analyses are available.

- [x] **L01** `B01 A04` Register Open Scriptures Hebrew Bible, Swete’s Greek Septuagint, the SBL Greek NT with MorphGNT and the Clementine Vulgate. Pin edition, version, tokenisation, language, script, direction and reference system. Check text, annotations and derived indexes separately for credit, redistribution, share-alike and offline terms.
- [x] **L02** `L01 B03 A05` Store original text, ordered word spans, source IDs and punctuation. Support Hebrew prefixes, variant readings, competing analyses and missing lemmas. Keep grammar, lexeme, sense and translation separate. Round-trip pointed Hebrew, accented Greek and Latin ligatures. Never use a display offset as a permanent ID.
- [x] **L03** `L02` Import each cleared witness in full with its own format adapter. Reconcile coverage against its own inventory. Build exact NFC, opt-in relaxed spelling and source-qualified lemma indexes. Test Greek final sigma and accents, Hebrew pointing and attached prefixes, Latin case, æ/ae and optional i/j and u/v variants. Show which search matched. Retain the original form and distinguish homographs.
- [x] **L04** `L03 B07` Index occurrences and cited many-to-many word alignments separately. Record edition, ordered endpoints, direction, basis and revision. Test a repeated word, one-to-many translation, disputed link, absent equivalent and a changed tokenisation. Invalidate affected alignments. Provide reverse lookup without asserting the reverse claim.
- [x] **L05** `L03 A06` Publish a test-only manifest of small word indexes keyed by language, edition and lookup term. Search in a worker. Return ordered positions, fetch the selected chapter and highlight the right occurrence. Round-trip right-to-left selection, keyboard access and stable links. Measure cold and warm loads. Missing packs must be identified.
- [x] **L06** `L04 L05` **Check.** Find בראשית in pointed Genesis, a Greek Septuagint word and Latin Verbum. Compare λόγος spelling with its lemma in John. In John 1:1 test one explicit local alignment among three occurrences on each side. Return to the same word. Confirm no other pair appears automatically. Repeat with an unfamiliar passage. Use private test data until human review.

## C. Review and publication

Build the approval boundary before inviting agents to suggest large numbers of connections. D and E can meanwhile use local examples.

**How review scales.** An editor can approve a reproducible batch of verbatim imports with a named edition, file hashes, transformation rules, coverage report and recorded exceptions. Isolate mismatches for individual review. Interpretive claims, disputed attributions and liturgical uses require their own evidence and decisions. Never let a batch decision cover later edits.

- [x] **C01** `A04` Define a small set of directed verbs with examples and counterexamples. Separate “quotes”, “refers to”, “is sung at”, “comments on” and “interprets as”. Document which relationships can be followed backwards and how the label changes.
- [x] **C02** `B03 C01` Store assertions, evidence, revisions, decisions and withdrawals separately. A revision identifies precise source snapshots and exact wording. Editing either creates a new pending version. Preserve the prior decision history.
- [x] **C03** `C02` Implement a private review queue with a local command to inspect, revise, decline, defer, approve and withdraw. Show before/after text and source context. Require a decision reason. Keep real review records outside the public repository.
- [x] **C04** `C02 B01` Build a research task template for Scripture, Fathers and liturgy. Each proposal contains one claim, source location, verb, evidence, alternative explanation and uncertainty. Reject unknown IDs and retain competing proposals.
- [x] **C05** `C04` Give a verification agent the source and locator first. Record its independent reading before comparing the proposal. Flag missing passages, copied attributions and two indexes repeating one witness.
- [x] **C06** `C05` Have a critic challenge the strongest claim and the reader-facing wording. Return a specific correction or a reason to reject it. Run one disputed example through revision and fresh verification. Escalate unresolved disagreement to a person.
- [x] **C07** `A05 C03` Generate the public catalogue, chapter files, permitted word indexes, search partitions and graph only from approved, rights-cleared revisions. Use the same partition builder for any edition. Exclude drafts, private notes and withdrawn endpoints. A passage needs no approved commentary to be readable.
- [x] **C08** `B07 C06` Prepare the [Roman, Byzantine and optional Anglican witnesses](README.md#5-how-to-keep-connections-trustworthy). Identify exact extracts, omissions, office and source. Produce a private review packet for the nine matches and liturgical uses.
- [ ] **C09** `C03 C08 B14 L06` **Human.** Review the language sources, permitted search indexes and at least one cited cross-language word alignment. Review the two reading editions as reproducible text batches using the inventory, exceptions and credits. Decide the nine matches and liturgical claims separately. Record exact revision decisions. Withhold disputed links without suppressing approved text. Require supported Roman and Byzantine journeys for release.
- [ ] **C10** `B14 C07 C09` **Check.** Export the approved collections twice and compare outputs. In a test copy withdraw a link, change another source using B13 and add a private marker. Confirm stale approvals expire. None may survive in public files, indexes or credits. Reconcile searchable IDs with approved text independently of link coverage.

## D. The text reader

Make the first complete interaction work in ordinary HTML. The 3D view will reuse the same state and actions.

- [x] **D01** `A06` Build one selection model for passage, edition, open evidence, active filters and prior selection. Test switching editions, switching views and clearing a filter against a tiny local example.
- [x] **D02** `D01` Show the chapter in reading order with the chosen verse marked and a way back to its context. Include source, edition and local label. Test narrow screens and enlarged text.
- [x] **D03** `D02` Resolve exact references and aliases from the catalogue. Search book, chapter, range, passage and liturgical titles. Exercise “Benedicite”, “Daniel 3”, an ambiguous title and a book added through data alone. No chapter-specific handlers.
- [x] **D04** `D03 L05` Add phrase search with MiniSearch in a Web Worker. Load index partitions on demand. Search across books and editions, preserve original wording, cancel stale requests and distinguish incomplete results from no matches. Verify word order and adjacency against the text. Test punctuation and an empty query. Offer exact, relaxed and lemma search where supported.
- [x] **D05** `D02 C01` Render a grouped list of neighbours and an evidence panel. Show the relationship verb, author or office, location, source link, basis for the claim and credit. Return focus to the item that opened it.
- [x] **D06** `D01` Encode the selection and route in a versioned URL fragment. Browser Back, Forward, reload and copied links restore the same state under the repository subpath. Unknown IDs give a recovery choice.
- [x] **D07** `D05 D06` Add a quiet Lectio Divina view. Hide motion and prompts, reveal connections only on request and restore the prior selection on exit. Print the passage, selected trail, references and credits without interface controls.
- [x] **D08** `D04 D05 D06` Add Playwright coverage for the whole journey with local fixtures. Test keyboard-only navigation, touch-sized controls, visible focus and recovery from a missing file. Include automated accessibility checks.
- [ ] **D09** `D08 C10` Use the full approved catalogue. Find a Psalm, a Gospel, a deuterocanonical passage and a passage with no links. Open local text, change chapter, share and return. Search all three languages, inspect a reviewed word link and return to the precise occurrence. Check Daniel 3:58 in Douay–Rheims and 3:59 in Brenton against the private WEB British 3:60 comparison.
- [ ] **D10** `D07 D09` **Check.** Start from the canticle title, inspect both offices, follow a source, change edition, enter quiet reading, print the references and reopen the link in a fresh browser. Record the result with 3D unavailable.

## E. Cosmos and the first working journey

- [x] **E01** `A06 C01` Implement the [seven colours, shapes and line styles](README.md#3-the-colours-of-the-stars) as shared design tokens. Include a labelled legend and test it in greyscale. Brightness expresses selection only.
- [x] **E02** `A05` Generate positions from catalogue IDs and typed links. Group distant books and load chapter detail on demand. Keep isolated passages selectable. Rebuild with a different book inventory and verify stable IDs retain their positions.
- [x] **E03** `D01 E01 E02` Lazy-load Three.js. Draw the example as batched points with bounded glow. The reader must remain usable while the graphics load, when WebGL fails and after a lost graphics context.
- [x] **E04** `E03` Add rotation, zoom, fly-to-selection and reset using pointer, touch and keyboard controls. Never capture scrolling or keyboard focus in the reading panel. Reduced motion jumps directly to the destination.
- [x] **E05** `D05 E04` Link picking and list selection both ways. A focused star reveals nearby labels and labelled lines. Choosing a line opens the same evidence panel as the list. Test overlapping targets and hidden layers.
- [x] **E06** `D07 E05` Preserve camera position and focus when changing between Cosmos, list and Lectio Divina. On mobile, let the reading sheet expand without obscuring its close or return controls.
- [x] **E07** `D08 E06` Run a usability critic through Daniel with mouse, keyboard, reduced motion and a phone viewport. Record a concrete failure or observation per path, fix reproducible defects and rerun the same steps.
- [x] **E11** `G10 E05` Display the source network at book, chapter and verse scales. Verify line/list agreement, direction, ranges, publisher overlap, no-graphics fallback and failed downloads.
- [x] **E12** `G11 E11` Trace the printed Deuterocanonical references from book to chapter to verse. Verify extra locators against both exports, attribute the source edition and test reverse navigation.
- [x] **E13** `E12` Make searchable figure names and shared wording selectable in the sky and list. Check exact textual anchors, namesakes, both Maccabean books outside the publisher index and return to selection.
- [ ] **E08** `D10 E07 A08` Run the same built app against two local catalogues. In the second, omit Daniel and load another book and trail through data files alone. Exercise search, map, list, evidence, share and print in both. Check the production package for private or test-only records. Keep the preview local until publication is authorised.
- [ ] **E09** `E08` **Human.** Ask a reader to try the journey unaided. Observe where they hesitate, whether they can explain a liturgical connection and whether they find their way back. Retest blockers and retain anonymised findings.
- [ ] **E10** `E09` **Check.** Require searchable approved collections, the Daniel journey and an unrelated route through the same controls. Save full-build instructions, performance observations, a tested fallback and coverage limits. A curated demonstration alone cannot pass.

## F. The wider Bible

Build comparative reading and named canon profiles on the existing inventories and indexes. Preserve local text when no alignment exists.

- [x] **F01** `B11` Derive a catalogue from the import report. Add profile-specific titles, aliases, order, inclusion and appendix status independently of source availability. Never collapse variant books sharing a display name.
- [x] **F02** `F01` Prepare the 73-book Catholic profile and one explicitly sourced Eastern Orthodox profile. Account for Esther, Daniel, Esdras, the Prayer of Manasseh, 3 and 4 Maccabees and Psalm 151. Preserve variant names and disputed status.
- [x] **F03** `F02` **Human.** Review both profiles with readers familiar with the relevant traditions. Resolve discrepancies against the cited edition. Identify unsupported books and local variations in the public coverage record.
- [x] **F04** `F02 B12` Audit inventory and search coverage against each proposed profile. Explain every mismatch as a source gap, different book division, import defect or unresolved decision. Fix defects in the shared importer and rerun B14.
- [x] **F05** `F04 B07` Register STEP TVTMS with version, terms and credit. Trial its rules on the Miserere, a split Psalm and the additions to Daniel. Preserve rule conditions, exceptions and source IDs. A rule that contradicts a checked match must raise a review item.
- [x] **F06** `F04 C07` Extend the public catalogue with reviewed profile membership, alternate labels and availability. Reuse the per-book files and search partitions. Switching profile must not duplicate stored text or expose withheld records.
- [x] **F07** `F02 D04 D06` Build book and chapter navigation, profile selection, dual Psalm labels and side-by-side comparison. Distinguish outside the profile, missing in the edition, awaiting alignment, not indexed and unavailable offline.
- [x] **F08** `F05 F06 F07` Load only requested chapters and search partitions. Verify that the Miserere opens from either numbering scheme and that a missing match cannot substitute a nearby verse.
- [ ] **F09** `F03 F08 C03` **Human.** Inspect source credits, book inventories, exceptional alignments and representative passages from each collection. Record decisions on exact import revisions. Attach a coverage report flagging any omissions.
- [ ] **F10** `F09 D10` **Check.** Verify complete accounted-for Douay–Rheims and Brenton inventories, correct local labels and working navigation at book boundaries. Run Daniel, Esther, both Miserere references and Psalm 151 against the release dataset.

## G. People, places and references

- [x] **G01** `B01 C01` Add source records for STEP TIPNR and OpenBible cross-references. Pin versions, identify reference systems and define attribution for transformed rows. Exclude separately licensed verse text and generated biographies.
- [x] **G02** `G01 B08` Parse the complete OpenBible reference file into directed candidates. Preserve ranges, votes, original reference system and source rows. Reconcile accepted, unresolved and malformed rows. Exclude third-party Bible wording.
- [x] **G03** `G01 B03` Import the full structured TIPNR identities, aliases and references with source IDs. Keep people, objects and places distinct. Test namesakes and alternative names. Require evidence before merging records.
- [x] **G04** `G03` Model alternative locations for one ancient place and show the source for each. If using OpenBible geography, isolate images and separately licensed geometry. The reader must be able to see uncertainty.
- [x] **G05** `G02 B12` Index candidate links against all compatible segments, retaining original numbering and unresolved rows. Recheck both Deuteronomy targets and distinguish an editorial reference from a quotation. Report gaps across Wisdom, Sirach, Tobit and Maccabees.
- [x] **G06** `G03 G05 C06` Build a repeatable research run for one underrepresented book. Save proposed, verified, challenged and unresolved counts separately. Show exactly which source generated each candidate.
- [x] **G10** `G05` Account for the pinned OpenBible batch in every reading edition. Export only credited source references and compatible reading links. Check both indexes against the complete original.
- [x] **G11** `G10` Recheck chapter cautions against actual labels and complete ranges. Preserve source addresses, test Psalm headings and shifts, and offer an alternate edition for missing matches.
- [x] **G12** `G11` Preserve each cross-book range as one citation. Test both parts, reverse links and all members against the archived source and native labels.
- [ ] **G07** `G04 G06 C03` **Human.** Review a first set of people, places and links, including the two Maccabees claims. Record the narrowest supported verb. Exclude unsupported cases and explain disagreements in the private log.
- [ ] **G08** `G07 D05 E05 F06` Add entity search, disambiguation, layer filters and reciprocal browsing. Keep the original direction and source visible. Show identical filtered results in the list and starfield.
- [ ] **G09** `G08` **Check.** Find a namesake without merging identities, inspect a disputed location and follow a reviewed deuterocanonical link. Verify that rejected links cannot surface through reverse lookup or search.

## H. The Fathers and Golden Thread

- [x] **H01** `B01 C01` Record author, work, section, edition, translator, intermediary, rights and citation link for a John 1 homily and a Eucharistic witness. Use BiblIndex for discovery. Keep citation-only records where quotation rights are unclear.
- [x] **H02** `H01 C02` Build one commentary importer. Distinguish a direct passage from an attribution through the Catena Aurea. Preserve who compiled the extract, who is credited and who translated the words.
- [x] **H03** `H02 C06` Research John 1 and the route from Exodus 16 through John 6 to the Eucharist. Verify each step separately. Include an example where direct authorship cannot be confirmed and show the weaker label.
- [x] **H04** `H03` Add a sourced creedal or conciliar witness to the John 1 journey. Identify its wording and scope. Have the critic test whether a later interpretation has been mistaken for the council’s words.
- [x] **H05** `H04 C03` **Human.** Review the two trails with Catholic and Orthodox perspectives represented. Record differences of interpretation. Permit parallel readings with named witnesses. Keep unverified generalisations private.
- [x] **H06** `C01 D01` Implement bounded pathfinding in a worker using Graphology or a tested equivalent. Filter before searching. Prefer short, specific, evidenced paths. Break ties deterministically and retain exact relationship IDs.
- [x] **H07** `H06 D06 E05` Build Golden Thread with two endpoints, a step list, source buttons and a shareable route. Test cycles, identical endpoints, parallel witnesses, hidden intermediaries and no path. Never silently relax filters.
- [x] **H08** `H05 H07 F06` Add author, work and tradition filters. Explain the role of each witness along both trails. If a link disappears, tell the reader which step is unavailable instead of silently changing the argument.
- [x] **H09** `D05 C03` Add a correction action that prepares a short report with public record ID, version and disputed claim. Let the reader inspect and choose whether to send. Test that private notes and reading history are omitted.
- [ ] **H10** `H08 H09 G09` **Check.** Complete both journeys from Scripture and in reverse from a witness. A reviewer can distinguish quotation, transmitted attribution, interpretation and doctrine, then identify the exact step to challenge.
- [x] **H11** `H02 C07` Import pinned patristic citation metadata and a conciliar contents register into private SQLite. Reconcile every source key, preserve attribution labels and report exceptions.
- [x] **H12** `H11 H08` Browse the indexed witnesses and councils in both directions where a source gives a reference. Check exact keys, numbering exceptions, keyboard navigation and empty results. Keep the index separate from editorial trails.
- [x] **H13** `H12` **Human.** Review exact metadata batches, coverage, rights and exceptions before distribution. Keep interpretive claims and extracts separate.
- [x] **H14** `H13 E13` Explore the published citation index and reading room in Cosmos. Follow a label to its indexed addresses, compare other labels at a verse and inspect collection membership. Match the list and the sky, preserve exceptions and test the return from Scripture.
- [x] **H15** `H14 H02` Prepare a private, reproducible full-text collection. Separate complete source units, excerpts and editorial matter. Check attribution, rights, chapter navigation and the original source for every work.
- [x] **H16** `H15 I04` **Human.** Review exact editions, text boundaries, rights and historical evidence before public distribution. Record what can be read, indexed and downloaded.

- [ ] **H17** `H16 H14` Browse all released full texts in Cosmos, filter by collection or printed opening address, read the selected text and return to the group. Test withheld links and non-graphics access.
- [x] **H18** `H15` Screen an Apostolic Fathers supplement against named print witnesses. Preserve alternate versions and uncertainty. Produce a private reading and exceptions packet.
- [x] **H19** `H18` **Human.** Decide exact supplement scope, editions, attribution, rights, omissions and permitted uses before release.

## I. Rings, history and the Church year

- [x] **I01** `E06 F07` Build the Empyrean layout with concentric book rings around Christ. Use the chosen profile’s order. Expand a book into chapters and preserve the selected passage through transitions and reduced motion.
- [x] **I02** `I01 F08` Scale the rendering by grouping distant stars, loading nearby labels and releasing unused geometry. Test repeated view changes at full corpus size. Confirm the nearby list still matches the visible selection.
- [x] **I03** `C01 A05` Define historical events and reception history separately. Represent approximate ranges, unknown dates, alternative chronologies and cited sources. No unknown date may become a precise point by default.
- [x] **I04** `I03 H03` Build History with a textual chronology and a visual timeline. Follow a passage into later commentary. Verify that the date of an event cannot be mistaken for the date of a manuscript or sermon.
- [x] **I05** `C08 F02` Define a calendar record with rite, jurisdiction, calendar basis, cycle, feast, service, source and reading ranges. Choose named Roman and Byzantine examples. Keep Anglican comparisons optional.
- [x] **I06** `I05` Prepare one fixed and one movable observance for each selected use from documented readings. State supported cycles explicitly. Test a date outside coverage, overlapping observances and a reading with omitted verses.
- [x] **I07** `I06 D06` Build Liturgical Year with a calendar selector, feast list and service detail. Return from a reading to the same observance. Distinguish two rites celebrating a feast on different dates.
- [x] **I08** `I04 I07 C03` **Human.** Check the historical ranges, feast assignments, calendar labels and liturgical permissions against the named sources. Include only the reviewed examples in the build and display the bounds of coverage.
- [ ] **I09** `I02 I08 H08` Preserve passage, edition, permitted filters, evidence and route across all six views. If a selected passage lacks an entry in a view, explain why and retain the return path.
- [ ] **I10** `I09` **Check.** Start at a feast, open its reading, view its historical reception, change layout and share the exact route. Repeat without graphics. Open an unsupported date and verify no invented reading appears.

## J. Languages, audio and offline reading

- [ ] **J01** `L06 C10` Extend language coverage with a documented lexicon or additional morphological analysis. Check text, annotation and derivative rights separately. Provide a citation-only fallback.
- [ ] **J02** `J01 B03` Attach cited senses and competing grammatical analyses to existing occurrences. Preserve their separate source identities. Round-trip Hebrew pointing, Greek accents and Latin punctuation without changing the display text.
- [ ] **J03** `J02 D04` Extend the existing word inspector with sense comparisons and coverage filters. Test a word with multiple senses and a translation with no reliable word alignment.
- [ ] **J04** `B01 D02` Prepare a short, explicitly reusable recording with a documented text, credit, permission and transcript. Build user-initiated playback, pause and a visible text fallback. No autoplay or dependency on audio for navigation.
- [ ] **J05** `J03 J04 C03` **Human.** Verify the examples against the named editions and the recording against the transcript. Check redistribution and offline rights. If a recording cannot be cleared, keep its task open and continue testing with local synthetic audio.
- [x] **J06** `A06 D06` Store bookmarks, reading preferences and last selection in IndexedDB with a schema version. Test clearing data, disabled storage and migration. Keep reading history off shared URLs.
- [ ] **J07** `J06 F06` Add a web app manifest, service worker and explicit reading downloads. Show size and coverage before download. Cache only allowed content with its credits and provide a removal control.
- [ ] **J08** `J07` Stage updates by manifest version. Activate a pack only when required files match. Simulate insufficient space, interruption and corrupt data. Preserve the last working pack and identify stale content to the reader.
- [ ] **J09** `J08 H08` Save a complete permitted trail with referenced passages, evidence and credits. Label remote-only items. Reconcile withdrawals on reconnect and test that a withdrawn step cannot be shown as current.
- [ ] **J10** `J05 J09` **Check.** Open a saved journey without a connection, inspect an original word, play a permitted recording or show its offline restriction, restart and return to a bookmark. Reconnect, update and remove the pack.

## K. Release and recovery

Start the release tooling as soon as the pilot can be packaged. Keep the public release decision separate from implementation.

- [ ] **K01** `E08` Establish a performance baseline on a named modest phone and desktop. Measure first readable text, transfer size, search response, frame stability and peak memory. Record numeric budgets with the test conditions and flag regressions in CI.
- [ ] **K02** `E08 C07` Generate `ATTRIBUTIONS.md`, per-record credits and a licence inventory from the source register. Document code and content terms separately. Fail the build for a missing notice, unapproved asset or restricted offline payload.
- [ ] **K03** `K02 A08` Build a Pages workflow that checks changes without deploying from pull requests. Prepare a versioned static artefact with a manifest, release notes, checksum and restore instructions. Rehearse deployment under a repository subpath locally.
- [ ] **K04** `K03 J08` Rehearse rollback between two build versions in an isolated preview. Restore the older reader and compatible data without reviving withdrawn records. Verify bookmarks, old links and cache recovery.
- [ ] **K05** `E10 F10 H10 I10 J10 K01` Run the complete regression matrix below with production-sized data. Record results, hardware and failures. Fix defects at their earliest cause. Retain every reproduced failure as a test.
- [ ] **K06** `K05 K04` Run independent content, accessibility and engineering critiques on the same release candidate. Classify failures by reader impact. Resolve incorrect quotations, misleading labels, leaked material, inaccessible journeys and data loss before release.
- [ ] **K07** `K06` **Human.** Obtain independent reader checks including Catholic and Orthodox perspectives and keyboard or assistive-technology use. Document exact remaining limitations, retest fixes and record a release decision against the candidate version.
- [ ] **K08** `K07` Rebuild from the approved inputs. Verify that the output matches the reviewed candidate. Include a coverage statement, test evidence, source register and migration notes in the release package. Update README status only when evidenced.
- [ ] **K09** `K08` **Human.** Confirm permission for the specific public deployment and destination. Once authorised, release the approved artefact through the prepared workflow. If approval or deployment fails, retain the last working version and log the outstanding action.
- [ ] **K10** `K09` **Check.** Test the deployed site in a fresh session. Reopen the Daniel and Eucharist links, verify the credits and offline pack, and check the live manifest against the approved build. Record the release URL, version, known limits and rollback target.

### Regression matrix

| Start here | Verify this | Also try |
| --- | --- | --- |
| John 1:1 and Genesis 1:1 | Greek, Hebrew and Latin matches return to one occurrence | Remove a word alignment and confirm the text and concordance survive |
| Catalogue with Daniel removed | Unrelated books still work in the same build | Add a new book and trail using only data |
| Every imported book | Inventory agrees with private reference and text indexes | Compare the public index with the approved subset |
| Benedicite | Same invocation across all three source files, two public reading editions, both offices | Back, refresh, plain list, quiet reading and print |
| Miserere | Both Psalm references resolve to the intended Psalm | A split Psalm and a verse range |
| Psalm 151 and Greek Daniel | Edition inventory and named profile explain availability | Switch profile mid-journey |
| 2 Maccabees 7:6 | Two editorial references with different evidential force | Unresolved target and rejected stronger claim |
| John 1 and John 6 | Direct and transmitted attributions remain distinct | Disputed author and removed evidence |
| Exodus 16 to John 6 | Every step has a named witness | No route, changed filter, withdrawn step |
| A fixed and a movable feast | Correct service, cycle and return path | Unsupported date and conflicting calendar |
| Saved journey | Credits survive offline reading and update | Storage denied, interrupted update and rollback |

Run every applicable route with keyboard and touch, normal and reduced motion, and 3D enabled and unavailable. Include a real screen-reader pass. Record an untested combination as open. Automated accessibility checks cover only part of that work.

## Keep improving the atlas

For each new book, work or feast, open a small batch named for the source and revision. Copy the relevant acceptance checks into new numbered tasks. Reuse the importer and the review process. Extend the shared model only when an actual source exposes a gap.

| Trigger | Repeat | Exit condition |
| --- | --- | --- |
| Source or terms change | B02, B11–B14, F04, C03, C07, K02 | Affected records reviewed, re-credited or withdrawn |
| Reader disputes a link | H09, C05, C06, C09 | Decision recorded, reporter’s example added to tests |
| A book has few witnesses | G05, G06, G07 | Measured gaps and a reviewed example or explicit absence |
| New layout or larger collection | D08, E07, I09, K01 | Same selection and source remain accessible within measured budgets |
| Release changes data or caches | J08, J09, K04 | Older links and interrupted updates recover correctly |

Stop an improvement loop when its acceptance check passes. If the same objection survives a revision, record the precise disagreement and seek a human decision. Additional agent agreement cannot substitute for missing evidence.

## Find ready work

Read left to right through the IDs beside each task. A human checkpoint can remain open while unrelated work continues. The handoff log records ownership. The checkboxes are the source of truth for completion.

<details>
<summary>Optional read-only progress check for contributors and agents</summary>

Run this Python snippet from the repository root. It prints actual completion counts and the open tasks with satisfied prerequisites. It does not inspect branches or the handoff log, so check claims before starting.

```python
from pathlib import Path
import re

lines = Path("TASKS.md").read_text(encoding="utf-8").splitlines()
pattern = r"^- \[([ xX])\] \*\*([A-Z][0-9]+)\*\* `([^`]+)` (.+)$"
tasks = {}
for line in lines:
    if not line.startswith("- ["):
        continue
    match = re.fullmatch(pattern, line)
    if not match:
        raise ValueError(f"Unrecognised task format {line}")
    mark, key, needs, label = match.groups()
    if key in tasks:
        raise ValueError(f"Duplicate {key}")
    tasks[key] = (mark.lower() == "x", [] if needs == "start" else needs.split(), label)

visited = set()
def visit(key, path):
    if key in path or key not in tasks:
        raise ValueError("Check dependency " + " -> ".join(path + [key]))
    if key in visited:
        return
    for parent in tasks[key][1]:
        visit(parent, path + [key])
    visited.add(key)

for key in tasks:
    visit(key, [])
done = {key for key, task in tasks.items() if task[0]}
print(f"{len(done)} of {len(tasks)} complete")
for key, (checked, needs, label) in tasks.items():
    missing = set(needs) - done
    if checked and missing:
        print("Recheck", key, sorted(missing))
    elif not checked and not missing:
        print("Human" if label.startswith("**Human") else "Ready", key, label)
```

</details>

## Handoff log

Codex · K03 preview · web/CNAME, web/src, Vite and preview checks, pipeline/empyreum/portable.py · GitHub Pages and Namecheap already list www.empyreum.live. The Actions build reads web/CNAME for public links. Typecheck and build passed for both the domain root and /empyreum/. Offline asset matching passed for both paths. Verify DNS, TLS and a live passage after propagation. K09 and K10 remain separate.

Codex · G07 / G08 / G09 · integration · sources/alpha, pipeline/verify_alpha.py, dev/connections.md and README · Publish five approved Marian readings and check figure and Cosmos navigation.

Codex · G08 / G09 · integration · web/src, web/tests, dev and pipeline · Add optional reviewed figure links and a direct figure route. Seven projection tests passed. The catalogue and approval pins are unchanged. G07 human review stays separate.

Codex · I02 / E06 · web/src/whole-sky.ts and style.css · [Build](https://github.com/mbaldwinsmith/empyreum/actions/runs/52094669250) passed 64 reader and 12 production checks. Live Douay–Rheims showed 35,811 stars. Cloud frame intervals exceeded a second at 1k so separate render cost from scheduling. Both regular and paused animation paths tested with fixtures. Physical phone timing remains open.

Codex · I02 / E05 / E06 · integration · web/src, web/index.html, web/tests and README · All verses and local benchmark. Synthetic projection, pixel writes and picking at 824 × 776 took 2.06 ms median at 35k and 5.53 ms at 100k in Node, excluding browser presentation. Verify live reading and return under E06. Physical Pixel 8 timing remains open.

Codex · E05 / E06 · integration · web/src, web/tests · Mobile star selection precedes activation. Local event and atlas checks covered drag, pinch, preselection, switching, direct Read and desktop clicks. Check the released phone layout under E07.

- 27 December 2026 · Codex · D09 / E08 / I09 · integration · web/index.html and web/src · Direct navigation, grouped connections and separate reading surface. All existing control IDs retained. Verify menu → Connections → evidence → Cosmos and passage → edition selector → sky. Physical mobile and assistive technology testing remain open under D09 and E08.

Codex · H17, G08, I09, J01 · sources/alpha, web/src and pipeline · integrate 43 approved revisions and verify Robertson §§1–57, calendar selections and links in the staged and live reader.

Codex · G08, H10, I09, L06, J01, J09, K01 · web/src, dev and private review · [Reader checks](https://github.com/mbaldwinsmith/empyreum/actions/runs/52086113642) · 57 reader and 11 production tests. Live related-star return and Greek lookup passed. Retest exact opening search after the address fix. Remaining checks include a modest phone, screen reader, complete offline trail and release rollback.

Keep live claims and blockers here. Move completed details to the relevant PR or test record, leaving the latest useful resume point. Never include personal information or private evidence.

| ID | State | Owner and files | Evidence or blocker | Next action |
| --- | --- | --- | --- | --- |
| G08, H10, I09 | verified on main | Codex · sources/alpha/cosmos*, pipeline/verify_alpha.py, docs | [Reviewed connections](dev/connections.md) · Divine Hospitality and Emmaus | [37 connections and 93 ranges](https://github.com/mbaldwinsmith/empyreum/actions/runs/52083665391) · keep further claims separate. |
| A01–A08, B01–B03, B05 | verified | Codex · contracts, pipeline, sources, web, CI | [Setup](https://github.com/mbaldwinsmith/empyreum/commit/34a704912f4cfbd2af3ff1d853e2a7148305119c) · [Reader and checks](https://github.com/mbaldwinsmith/empyreum/commit/bee4467c1204725a07e4079378a65dc9ee2da983) · [Inventory](https://github.com/mbaldwinsmith/empyreum/commit/ca631a4d81c0b86a5d6cbd6282d3212b1fd9b5b9) · Clean `python3 check.py` passed 13 Python and 3 web tests plus build. Renamed field failed as expected. Chromium passed at 375 and 1200 px. Hosted CI awaits a pull request. | B04 |
| B04, B06–B12 | verified | Codex · pipeline, sources, tests, DEVELOPING.md | [Import and search](https://github.com/mbaldwinsmith/empyreum/commit/85f7fc5a9495a6b7bdd886ef91c96df0ffc00229) · Clean `python3 check.py` passed 25 Python and 3 web tests plus build. [Offline rebuild and five catalogue checks](DEVELOPING.md#import-and-check-the-private-catalogue) reconciled 206 books, 102,485 records, 102,455 indexed texts, 412 boundary probes, nine proposals and both Deuteronomy targets. No books quarantined. | B13. Keep 287 unparsed citations and 42 origin differences visible for review. No approval or publication. |
| K03 preview only | verified | Codex · web, .github/workflows, DEVELOPING.md | [Preview only](DEVELOPING.md#development-preview-on-github-pages) authorised separately from release. Clean sparse build passed, extra file rejected, 25 Python and 4 web tests passed. Chromium opened the sample and local catalogues at 320, 375 and 1200 px without uploads. | [Pages build and deploy](https://github.com/mbaldwinsmith/empyreum/actions/runs/51123988497) succeeded. Opened the [live preview](https://mbaldwinsmith.github.io/empyreum/) in a fresh tab and read both sample lines. K03 and K09 release checks stay open. Resume B13. |
| D01–D02, private bundles | verified | Codex · pipeline, contracts, web, checks | [Reader](https://github.com/mbaldwinsmith/empyreum/commit/537f909e4c333704074b98f394ac98797403d373) · `python3 check.py` passed 28 Python and 9 web tests plus build. Six full-import checks covered 64,427 reading records. [Pages](https://github.com/mbaldwinsmith/empyreum/actions/runs/51202411637) passed and live sample verse selection worked. Chromium passed offline, 320/375/1200 px, 200% text, edition recall, verse jumps, aliases, split labels and note-only content. | D03 has exact references and simple phrase lookup. Extend to ranges and titled passages. Keep private copies outside Pages. B13, C09 and release gates remain open. |
| C01, D05, D06, J06 | verified | Codex · contracts, pipeline, sources, web, dev, checks | [Study reader](https://github.com/mbaldwinsmith/empyreum/commit/8f9ec9f07cd3e20e2e44864d38d417903a44d37f) · 30 Python, 12 web and seven full-import checks passed. [Private study copies](DEVELOPING.md#private-study-copies) contain 102,485 records, 572 linked citations with 796 pairs and 287 printed-only citations. Chromium passed offline and at 320, 375 and 1200 px with reverse lookup, source discrepancies, link recovery, history, storage migration, clearing and unavailable storage. [Pages](https://github.com/mbaldwinsmith/empyreum/actions/runs/51256672771) succeeded. A live sample link restored First Light 1:2. | B13 next for safe snapshot changes, then B14. D03 for ranges and titled passages. Two Brenton citations have conflicting note labels. Keep references private pending human review. |
| Scripture alpha · C07, K03 subset | verified | Codex · pipeline, sources/alpha, web, dev, Pages | [Implementation](https://github.com/mbaldwinsmith/empyreum/commit/4738161b6ea236b187d21909d1236194147d261a) · [Publication scope and counts](sources/alpha/README.md) · [Pages build and deployment](https://github.com/mbaldwinsmith/empyreum/actions/runs/51260515753). 31 Python, 12 web, seven full-import and one complete upload test passed. All 3,840 chapters checked. Swapped IDs rejected. Chromium passed at 320/375/1200 px and all three downloads opened offline. Verified Genesis 1 and all three Daniel links live at 3:58, 3:59 and 3:60. | Text-only alpha. Keep private notes, references and claims out. C07, C09, K03 and K09 remain open for broader release. B13 next for changed snapshots, D03 for named passages. |
| B13, B14, D03, C02, C03, L01 | verified | Codex · pipeline, sources, web, contracts, dev, guides | [Implementation](https://github.com/mbaldwinsmith/empyreum/commit/f99e70f1caf11556da783ace8e84f6b576ad952b) · [Language credits](sources/languages.json) · [Rebuilds](DEVELOPING.md#updates-and-full-rebuilds). 35 Python, 15 web, seven full import and one upload test passed. Changed and deleted records matched a clean rebuild. Both full passes covered 206 books and 412 boundary checks. Private review tested with synthetic decisions. Chromium passed at 320, 375 and 1200 px and all three offline editions opened the Benedicite. [Pages](https://github.com/mbaldwinsmith/empyreum/actions/runs/51285228645) passed. Opened the shared Douay–Rheims Daniel 3:57–90 link live, with focus on verse 57. | L02 next. Keep original-language packs private until alignment and rights checks. C04 then C05 for independent research and verification. No real claims approved. Keep the 287 printed-only citations, 42 numbering discrepancies and two unanchored targets visible for review. |
| L02–L06, C04–C06, E01–E02 | verified on main | Codex · pipeline, web, sources, contracts, workflow and dev | [Implementation](https://github.com/mbaldwinsmith/empyreum/commit/9b6364edcffe3b7acafd383bcd342e5c307cf60a) · [Approved scope](sources/alpha/README.md) · [Pages](https://github.com/mbaldwinsmith/empyreum/actions/runs/51313657075). Passed 40 Python, 18 web, seven import and three upload tests. Reconciled 1,644,039 occurrences. Chromium passed at 320/375/1200 px, including RTL restoration, missing indexes, the first John 1:1 pair, parallel invocations and greyscale SVG navigation. Search for λόγος in John gave 17 exact and 40 lemma hits. Live checks verified the Greek–Latin round trip, 330 Greek NT lemma hits for λόγος, the Daniel parallel addresses and the map link from Deuteronomy 32:36 to Hebrews 10:30. | E03 next. Correct the singular wording for a single publisher link in the map. The [review workflow](dev/research.md) was exercised with a synthetic dispute. C08 and the human C09 checkpoint remain open for wider review. The public release excludes private packets, notes and liturgical interpretation. |
| E03, E04 · responsive reader | verified on main | Codex · web, dev, pipeline | [Implementation](https://github.com/mbaldwinsmith/empyreum/commit/1c1c5fbedecc2bc1e4a575f8d7903be79e1176f2) · [Software rendering](https://github.com/mbaldwinsmith/empyreum/commit/e460df9f967ac0c85611a4cb1da136a1d9656316) · [Pages](https://github.com/mbaldwinsmith/empyreum/actions/runs/51857528551) · [Browser check](dev/check-constellation.py). Replaced the SVG map with a lazy 3D constellation. Passed 40 Python, 20 web, seven import and three release tests. Chromium verified full-page phone reading in both orientations, right-hand tablet and desktop reading, keyboard, touch, resize, shared links and text fallback when the chunk fails, no drawing context exists or a WebGL context is lost. On the live site with WebGL disabled, the software renderer displayed the constellation, the Ruth star opened Ruth 1 on the right and closing retained the selection. | E05 next. Test dense labels and citation picking, then compare gesture comfort on physical devices. |
| D04, D07, E05, E06 | verified on main | Codex · web, dev, guides | [Implementation](https://github.com/mbaldwinsmith/empyreum/commit/8d0c68436ad3eb36aee6964257ac223c6e7c60e3) · [Pages](https://github.com/mbaldwinsmith/empyreum/actions/runs/51930727146) · `python3 check.py` passed 43 Python and 22 web tests. Seven full-import checks, three alpha checks and the study, alpha, words, constellation and discovery browser journeys passed. Checked cancellation, missing edition, line/list parity, print through the last verse, keyboard return and graphics fallback. Live Hebrews 10:30 gave two editions, three WEB references and restored Lectio focus. | D08 accessibility and touch checks, then E07. Actual phone and tablet comfort still needs testing. |
| G01–G03 | verified on main | Codex · pipeline, sources, dev | [Pinned private import and reproduction](dev/README.md#private-candidate-indexes) · 344,799 OpenBible rows, 88,150 ranges, 4,248 STEP identities and 5,590 forms. Four unresolved occurrence markers. Python tests and full private rebuild passed. | G05 resolve candidates against native addresses. G04 can proceed separately. No automatic publication. |
| C08, H01 | prepared and checked privately | Codex · [bibliography](sources/patristics.json), private packet | All nine pinned readings matched catalogue IDs, snapshots and text. Private Empyreum-Review-Packet.zip contains separate source files, five paired investigations and 14 blank decisions. No private claims or review outcomes in Git. | Independent source reading, critique and human C09 decisions remain open. Keep citations separate from quotation rights. H02 can start with fixtures. |
| G05, G06 | verified on main | Codex · pipeline, sources, dev | [Implementation](https://github.com/mbaldwinsmith/empyreum/commit/2a036edad51ca4e8c0c11bfdca500dfe05900505) · [Commands and gaps](dev/README.md#edition-matching-and-private-research). 344,799 source rows reconciled per edition. 350,718 structural candidates across three snapshots. Verified 618,520 reverse memberships, withholding numbering conflicts and cross-book ranges. Two WEB British 2MA runs produced the same 26 proposals. Both Deuteronomy references resolved with different evidence methods. Three full concordance tests passed. | Independent readings, criticism and G07. No new public links or automated quotation claims. |
| G04, H02 | verified on main with private examples | Codex · pipeline, tests, dev | [Private reader](dev/README.md#private-witness-reader). Checked two contested location proposals against one STEP place identity. Imported a continuous homily and a separate attribution through a compiler. Unknown individual translator retained. Empyreum-Connections-Review.zip tested offline at 320 and 1250 CSS pixels. | H03 next. G07 and C09 still require individual decisions. No private material in the deployment. |
| D08, E07 | verified on main | Codex · web, dev, guides | [Deployment](https://github.com/mbaldwinsmith/empyreum/actions/runs/51933238396) · [Accessibility checks](DEVELOPING.md#accessibility-regression). `python3 check.py` passed 48 Python and 22 web tests, plus seven full import and three publication checks. Study, alpha, words, constellation, discovery and access browser suites passed. Fixed an obscured verse target, small Find button and long keyboard path. No axe violations in the 15 tested states. | Test physical devices and assistive technology. C07 and F01 can proceed while human reviews remain open. |
| F01, F02, F04 | verified on main | Codex · pipeline, sources | [Coverage audit](dev/README.md#canon-profiles-and-search-audit) checked 206 native books, 102,455 searchable texts and 30 note-only addresses. Draft USCCB and OLEB lists have 73 and 78 entries respectively. | F03 needs human review of local practice and book divisions. Proceed with F05. |
| H03, H04 | private review packet prepared | Codex · research, separate verifier and critic | Empyreum-Readers-Review.html contains twelve proposals with sources, revision fingerprints and objections, plus both profile tables. Tested offline layout at 320 and 1250 pixels. No private claims committed. | H05 requires individual editorial review with both traditions represented. |
| C07, H06, H07 | verified on main | Codex · pipeline, web, dev | [Code](https://github.com/mbaldwinsmith/empyreum/commit/c186da2971a64f8daf547dc61eebb51ac10b85f0) · [Pages](https://github.com/mbaldwinsmith/empyreum/actions/runs/51937771224) · [Golden Thread](dev/README.md#golden-thread-and-editorial-releases). Verified a live two-step Maccabees route. 50 Python, 24 web, seven full import and three staged publication checks passed. Study, alpha, words, constellation, discovery, access and thread browser suites passed. | No public editorial records. Mirror withdrawals in the release policy and rebuild. C09 remains open before C10. H09 can proceed. |
| F03, H05 | owner accepted for this release | Project owner · Codex integration | Owner confirmed review and acceptance of the two profile tables and both trails in the preceding packet. [Pins](sources/alpha/guide-release.json) identify all twelve revisions. Preserve distinct witnesses and local reception. No separate reviewer identities or ecclesial endorsements recorded. | H08 next. C09 and F09 concern separate decisions. |
| F05–F08, H09 | verified on main | Codex · pipeline, sources, web, dev | [Code](https://github.com/mbaldwinsmith/empyreum/commit/640690503d21ac5b03572736d6f488253eb82325) · [Pages](https://github.com/mbaldwinsmith/empyreum/actions/runs/51939752129) · [Trial and exceptions](dev/README.md#reading-guide-and-numbering-trial). 53 Python, 26 web, seven full import and three publication checks passed. Study, alpha, constellation, words, discovery, access, thread and comparison browser suites passed. [Full comparison check](dev/check-alignments.py) verified 746 directions across 36 chapter comparisons plus retry. Mock issue contained only the visible report. | Keep the three conflicting Daniel rule groups flagged. Extend the 207 checked groups with exact passage evidence. Manual comparison covers all three English editions. |
| G10, E11 | verified on main | Codex · pipeline, sources, web, dev, Pages | [Code](https://github.com/mbaldwinsmith/empyreum/commit/d61e40fb4d828036a3c6b01d168eabc386c38049) · [Pages run](https://github.com/mbaldwinsmith/empyreum/actions/runs/51942327053) · [Audit](sources/alpha/README.md#openbible-network--26-december-2026). 344,799 rows checked in each of three editions. 344,781 grouped at book level and 145,732 distinct rows navigable in one or more editions. The private adjacent view yielded 77,287 distinct directed connections between different chapters in Douay–Rheims, 30,824 in Brenton and 77,319 in WEB British. Checked 53 Python, 28 web, 7 import, 3 concordance and 4 staged tests. Private study and eight packaged browser suites passed after fixing shared-line picking, landscape taps and accessible names. | Treat these as source suggestions. 199,049 book-only rows and 18 cross-book ranges need further numbering work. Next H08. Keep C09, F09 and G07 independent. |
| G11, E12 | verified on main | Codex · pipeline, sources, web, dev, Pages | [Code](https://github.com/mbaldwinsmith/empyreum/commit/e65208e716ea2795d3c39bc6c42d880a4d041630) · [Pages run](https://github.com/mbaldwinsmith/empyreum/actions/runs/51945074721) · [Audit](sources/alpha/README.md#edition-routing-and-deuterocanonical-notes). Recovered 199,049 rows including 52,769 involving the Psalms. 344,781 now have a reading in at least one edition. Independent checks covered Psalm divisions, fallback ranges and 23 extra printed destinations. 56 Python, 29 web, 7 import, 3 concordance and 5 staged tests passed, along with private study and eight packaged browser suites. | Retain 18 cross-book ranges for separate work. Reading locations do not establish equivalence. Seek anchored evidence for 3 and 4 Maccabees. Next H08. Keep C09, F09 and G07 open. |
| G12, E13, H08 | verified on main | Codex · pipeline, sources, web, dev, Pages | [Code](https://github.com/mbaldwinsmith/empyreum/commit/76588ec60ec72699c5c7e4031e990efdb862164e) · [Pages run](https://github.com/mbaldwinsmith/empyreum/actions/runs/51949919376) · [Evidence](sources/alpha/README.md#cross-book-ranges-and-constellation-layers). All 344,799 lines have a reading. Verified 471 matches across 36 literal searches, plus 12 accepted guide cards and three filters. 57 Python, 32 web, 7 import, 3 concordance and 6 publication tests passed. Private study and nine packaged journeys passed. Rechecked narrow labels, both renderers and cross-book reverse navigation. | Liturgical wording and figure searches are selective. Keep personal identities, interpretive connections and use in particular rites subject to review. Next I01. C09, F09 and G07 remain open. |
| I01, I02 | verified on main | Codex · web, pipeline, sources/alpha, dev, contracts | [Code](https://github.com/mbaldwinsmith/empyreum/commit/765d68a9f26cb26a505b1fafde4fba11f91784dd) · [Pages run](https://github.com/mbaldwinsmith/empyreum/actions/runs/51952565418) · [Empyrean checks](dev/README.md#empyrean-checks). Verified all six profile and edition combinations, the shared Ezra and Nehemiah volume, the 176 verses of Psalm 118 and the exact Psalms 50:3–21 return link. `python3 check.py` passed 57 pipeline and 36 web tests. Ten import and concordance checks, six staged checks, offline study and ten browser suites passed. WebGL retained five buffers and 24 labels after 18 round trips with links off. | The online guide supplies book order and the existing Son search. Real-device screen reader review remains open. Next I03. C09, F09 and G07 remain human decisions. |
| H11, H12 | verified on main | Codex · pipeline, sources, web, dev, contracts | [Importer](https://github.com/mbaldwinsmith/empyreum/commit/499532e664990ee0a3a15415e5574838b3d72335) · [Pages run](https://github.com/mbaldwinsmith/empyreum/actions/runs/51956938666) · [Audit](dev/README.md#fathers-and-tradition-import). Fresh retrieval and offline rebuild produced identical files. Reconciled 68,240 entries at 18,656 keys, 38 external destinations and 759 exceptions. Two work fields continued the quotation, so both are withheld. Added the separate locator for Cyril’s anathemas. | The 349 attribution labels include intermediaries and collective works. Keep raw sources and the audit database private. |
| H13 | owner approved · verified on main | Owner · 26 December 2026 · Codex · publication and reader | [Release scope](sources/alpha/README.md#fathers-and-tradition-metadata) · [Code](https://github.com/mbaldwinsmith/empyreum/commit/16ff5635a1645be1970cb68a1230391ead211d7b) · [Pages](https://github.com/mbaldwinsmith/empyreum/actions/runs/51957684135). Owner confirmed publication of batch `dac17c0e0be7` for attributed source discovery and same-address comparison only. Verified 67 pipeline and 38 web tests with `python3 check.py`, seven staged and three independent batch checks, offline study and eleven browser suites. Retested the Psalm 118 touch journey after waiting for the cross-reference list to settle before reading star coordinates. | 642 unconfirmed work labels and 117 unavailable verse jumps. Human screen reader review remains open. No general approval of authored interpretations, quotations or liturgical assignments. Next I03. C09, F09 and G07 remain open. |
| H14 | verified on main | Codex · web, dev, README · 26 December 2026 | [Code](https://github.com/mbaldwinsmith/empyreum/commit/d4b6adede958b9349d26ca9ffcb872dcea4a484f) · [Pages](https://github.com/mbaldwinsmith/empyreum/actions/runs/51961020792) · [Checks](dev/README.md#exploring-the-catalogue-in-cosmos). Owner confirmed Sources and Exceptions for H13 batch `dac17c0e0be7` including the existing treatment of 642 work labels and 117 missing jumps. Reconciled 56,967 label and address pairs across 68,240 entries. Compared all 38 section titles, credits and URLs against the projection. Passed 67 pipeline, 43 web, seven staged and 13 import, concordance and reception checks, private study and twelve browser suites. | No additional extract or interpretation rights. Human screen reader review remains open. Next I03. C09, F09 and G07 remain separate decisions. |
| I03, I04, H15 | tested locally · awaiting H16 and integration | Codex · build/history · 26 December 2026 · pipeline, web, sources, dev, contracts | [Reproduction and evidence](dev/README.md#history-and-full-text-review) · [History v1](contracts/README.md#history-review-v1). Private projection `ae7f221f7f15`. Screened 1,073 files against 16 volumes. Retained 1,027 units, 528 opening references to 479 verses and seven council dates. Verified 72 pipeline, 45 web, seven staged and 13 import, concordance and reception checks, offline study and 13 browser suites. A search timed out with twelve concurrent browsers. The same check passed alone and the complete suite passed with at most four concurrent browsers. Verified offline and in-app History at 320 and 1,200 px. | Automatic approval review blocked the public main update pending H16. Keep the checkboxes open until integrated. No public data release. Human review of the editions, rights, historical evidence, editorial boundaries, 46 omitted files and eight conflicting headings remains open. Next independent task I05. |
| H16, H15, I03, I04 | owner approved · verified on main | Owner and Codex · 26 December 2026 · sources/alpha, pipeline, web, dev, contracts | [Decision](sources/alpha/README.md#history-and-patristic-texts) · [Code](https://github.com/mbaldwinsmith/empyreum/commit/82a141cba3e8d92138b93aff9f5df4e2913d6bdb) · [Pages](https://github.com/mbaldwinsmith/empyreum/actions/runs/51967672649). Owner confirmed checking the sources and content and approved public integration of batch `ae7f221f7f15`. Reassembled all 1,027 writings from the directory and individual files. Checked 528 heading links to 479 WEB British addresses, 46 omitted files and eight withheld jumps. Passed 73 pipeline, 45 web, eight staged and 13 import, concordance and reception checks, offline study and 13 browser suites. Verified public directory, reader pin, four John 1:1 texts and entire search projection over HTTPS. Tested direct entry, local import, on-demand reading, damaged responses, full search and Scripture return at 320 and 1,200 px. | Preserve the distinction between 272 matching headings and 256 printed-only links. Human screen reader review remains open. Next I05. C09, F09, G07 and I08 are separate decisions. |
| H19, I08 | owner approved separately · integrated | Codex · 27 December 2026 · web, pipeline, sources/alpha | [Release](https://github.com/mbaldwinsmith/empyreum/commit/a6cb49e00e757e0ae7ebfe3c6bc4c5da87135f76) · [Pages checks](https://github.com/mbaldwinsmith/empyreum/actions/runs/52037031634) passed. 1,045 distinct texts and five selected services. | Verify live routes. |
| I09, L06, G07, J01 | ongoing | Codex · web/src and tests, private research · 27 December 2026 | Calendar calculations, word distribution and comparison, local study and cross-collection lookup. Check production build, browser and private evidence. | No new public interpretations. |
| H17, I09, I10 | tested locally · build/reading-journeys | Codex · web/src and web/tests · 27 December 2026 | 47 web tests, typecheck and preview build. [Browser journey](web/tests/reading_journeys.py) passed at 320 and 1200 px with WebGL2 on and off, using verified calendar and history data with a small Scripture and guide fixture. Shared Nativity → John 1:1–5 → History → paragraph in rings, returned to service, checked omitted ranges, unsupported date and writing group focus. | Repeat against complete Pages staging. Check all six views, filters and evidence before sign-off. No new interpretations or approvals. |
| I09, I10 | branch checks passed · awaiting integration | Codex · web/src/main.ts, thread.ts and web/tests/cross_views.py · 28 December 2026 | On main, Golden Thread silently traced an unrelated route and lost the reader URL on dismissal. Preserved entry address, matched endpoints by edition and range, and explained missing coverage. Ran the [six-view companion](web/tests/cross_views.py) at 320 and 1200 px with and without WebGL2 on a local build using the public catalogue. Check alongside [History and calendar](web/tests/reading_journeys.py). | Recheck on integration. No new interpretation or data release. |
| G08, H10, I09, I10 | integration · 28 December 2026 | Codex · web/src, web/tests, sources/alpha, pipeline/verify_alpha.py | 54 Eucharistic and 22 New Eve readings linked from the existing roots. Compared every projected range with its reviewed URL. [Browser checks](web/tests/constellations.py) cover both indexes, sources, direct entry and reverse lookup. | Verify Pages and keep independent reader assessment separate. |
| I04, I09 | owner approved · integration · 28 December 2026 | Codex · sources/alpha/semantic.json, web/src/semantic-pin.json, pipeline/verify_alpha.py | Follow 15 approved comparisons in both directions. Added Genesis 3:6–8 and 13 qualified comparisons, including one combined witness at 1 Esdras 6:15–16. Clarified verse 12 within the existing 1 Kings 11:9–12 link. | Check 817 readings and 822 routes. Three proposals remain outside this release. |
| I04, I09 | owner approved · 28 December 2026 | Codex · web/index.html, web/src, web/tests | Living Catena, type and reading controls. Source, context, edition boundaries and return to selection checked. See web/tests/catena.py and dev/reader-catena.md. | Independent reviews complete. Check Pages, physical phone use and assistive technology. |
| D04, I04, I09 | owner approved · 28 December 2026 | Codex · web/src, web/tests | Find reviewed readings by verse, writer or note, and full-text hits by paragraph with verified sources. Check navigation, cancellation and scope. | Check Pages and keep further search experiments private pending review. |
| D04, L05, I04 | owner approved · 28 December 2026 | Codex · web/src, web/tests | Ranked retrieval, device index, language results and query operators. Three independent reviews complete. Verify equal counts under reduced quota, keyboard cancellation and focus return. | See web/tests/search_access.py and dev/search-access.md. Physical device and screen reader trials remain open. |
| I09, I10, I05, I06 | owner approved · 28 December 2026 | Codex · web/src, web/index.html, web/tests | Living Cosmos links 337 catalogue records, 817 Catena comparisons and 1,133 passage ranges. Check editorial labels, overlapping verses, keyboard return and the ten 2027 feast comparisons via web/tests/living_journey.py. | Keep full study file local to the tab. Source permissions and physical assistive technology trials remain open. |
| I09, I10, D04 | usability iteration · 28 December 2026 | Codex · web/index.html, web/src, web/tests/universal_search.py | Keep the star map first. Check a reference, open the reader, return to the selected result and recover from an empty query. Three critics tested four dimensions. | Recheck the public build. Physical phones and assistive technology trials remain open. |
| I09, I10 | figure navigation · 28 December 2026 | Codex · web/src, web/index.html, web/tests/figures.py | Keep the sky first. Test 49 guides and 155 WEB British passage routes, both search surfaces, shared verses, evidence Back and reader return. Unlisted names are literal matches only. | Recheck live and with physical screen readers. No change to editorial approvals. |
| I09, I10 | responsive layout · 28 December 2026 | Codex · web/index.html, web/src, web/tests/responsive_layout.py | Keep References intact beside paging controls and reflow map, reading and study views. | Three independent layout reviews and 39 map regression cases passed locally. Verify Pages and physical phone rendering. |
| I09, I10 | tested · feature/figure-sky | Codex · web/src, web/tests/figure_sky.py, README | All figure links with eight highlighted rows, category filters and zoom labels. Staged Chromium checked 49 figures and 125 pages, recovery after index failure, 155 routes and 39 responsive configurations. TypeScript, 85 Vitest tests and production build passed. Independent desktop 9.3/10 and emulated mobile 9/10. | Check on physical phones and after integration. Existing editorial decisions unchanged. |
