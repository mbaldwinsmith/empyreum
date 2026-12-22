# Empyreum · Implementation plan

[Project vision](README.md) · [First working journey](#e-cosmos-and-the-first-working-journey) · [Release checks](#k-release-and-recovery) · [Find ready work](#find-ready-work) · [Handoff log](#handoff-log)

**Start here.** Read the [Daniel 3 comparison](README.md#5-how-to-keep-connections-trustworthy), then take **A01**. With a separate workspace, **A02** or **A03** can start independently. After any change, use the checkboxes and the handoff log to choose the next task.

**Starting point.** The repository contains the project plan and MIT licence. A separate SQLite experiment used short, hand-transcribed fragments. It recorded nine proposed matches, two unresolved note targets and zero approved matches. Reproduce its results from the publishers’ files. Everything needed to start is in the README and its public sources.

**First release.** A reader can start with the Benedicite, follow the angels through two editions of Daniel, inspect how the song is prayed, return to the same line and share the journey. The map, plain list and quiet reader all work.

**Feature-complete v1.** Extend that working journey to the complete Douay–Rheims, Brenton’s Septuagint, named canon profiles and all six [views](README.md#2-ways-to-explore). Each view must support a real, reviewed journey. The first collections of patristic texts, languages, calendars and recordings can be small. Publish their limits. A reader must be able to tell a missing source from a missing connection.

## Progress at a glance

The last checkbox of each section is its acceptance test. Follow the dependency IDs on individual tasks. An entire section need not finish before another begins.

| Work | What someone can inspect when it passes | Check |
| --- | --- | --- |
| [A · Foundations](#a-foundations) | A clean checkout runs the same example locally and in CI | A08 |
| [B · Scripture](#b-scripture) | Three real editions preserve the order of the song | B10 |
| [C · Review](#c-review-and-publication) | A reviewer can approve a source and withdraw it again | C10 |
| [D · Reader](#d-the-text-reader) | A keyboard user can find a line, check its source and get back | D10 |
| [E · First release](#e-cosmos-and-the-first-working-journey) | The same journey works in the sky and in quiet reading | E10 |
| [F · Wider Bible](#f-the-wider-bible) | Books, editions, missing passages and alternate numbers are intelligible | F10 |
| [G · Connections](#g-people-places-and-references) | Names and references lead to evidence, including disputed cases | G09 |
| [H · Tradition](#h-the-fathers-and-golden-thread) | A reader can follow a Eucharistic thread and challenge a claim | H10 |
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
| A01–A03 | Passage contract, source register, parser fixture and CI | B06 for real text, D01 for local UI |
| A05–A06 and C01 | Reader state, graph positions and evidence controls | E05 for the first selectable star |
| B07 and C06 | Prepare the human review packet while engineering works on local examples | D09 for reviewed data |
| F04 | Resolve note targets and test verse rules on separate source records | G08 for live relationships |
| E08 | Prepare performance, attribution and rollback checks while readers try the pilot | K05 for the combined build |

These are useful branch points. Each task’s listed prerequisites still apply. Share a versioned example file between workstreams and give one owner responsibility for changing its schema.

**Prompt for a returning agent**

> Read README.md and TASKS.md. Check the handoff log, repository state and applicable instructions. Pick the earliest ready task that unlocks a reader-visible result. Tell me its ID and acceptance check. Implement it, test it and update the log. Preserve other work. If blocked, identify an independent ready task. Do not infer permission to publish, spend money or approve content from an unchecked task.

## A. Foundations

The first bottleneck is agreement on what a passage, a reference and an approval mean. Resolve it with one small example before importing books.

- [ ] **A01** `start` Write the Daniel acceptance example in `tests/fixtures/daniel/`. Record the [three source links and expected labels](README.md#5-how-to-keep-connections-trustworthy), including Greek Daniel versus Daniel. For angels, expect Douay–Rheims 3:58, Brenton 3:59 and WEB British 3:60. Use labels and short test strings. A reader can check all nine cells without running code.
- [ ] **A02** `start` Create a minimal Vite app with strict TypeScript in `web/`. Commit the npm lockfile, pin the runtime and document local commands. A clean install can build and serve a titled HTML page under `/empyreum/`.
- [ ] **A03** `start` Set up `pipeline/` with Python, uv, SQLite and pytest. Commit the lockfile, pin the interpreter and ignore local inputs, review data and generated builds. Run one database test without network access.
- [ ] **A04** `A01` Specify stable IDs for edition, local segment, passage, entity, evidence and assertion revision in `contracts/`. Model a split verse and two separate witnesses for one claim. An ID survives a corrected label.
- [ ] **A05** `A03 A04` Define Pydantic export models and generate versioned JSON Schema. Commit minimal valid and invalid examples. Fail on unknown versions, missing source IDs and private fields in a public record.
- [ ] **A06** `A02 A05` Derive TypeScript types and validate incoming JSON at runtime. The reader accepts the valid fixture and explains why the bad one failed. Cover both with Vitest.
- [ ] **A07** `A02 A03` Add a single documented local check command and a GitHub Actions check for pull requests. Run the Python suite, type checks, web tests and build. No publishing credentials or paid services are needed.
- [ ] **A08** `A06 A07` **Check.** Rebuild from a clean checkout. Deliberately change a field in a temporary copy and prove CI catches the mismatch. Restore it and record a passing run.

## B. Scripture

Start with one real book file per edition. Keep acquisition separate from parsing so a broken download cannot stop reader development.

- [ ] **B01** `A01` Start `sources/` with public records for `engDRA`, `eng-Brenton` and `eng-webbe`. Include publisher, edition, source and terms URLs, permitted use, required credit and a modification log. Validate against [the register](README.md#4-datasets-and-editions).
- [ ] **B02** `A03 B01` Implement explicit download and local-file import modes. Record retrieval metadata, archive checksum and parser version. Preserve prior snapshots. Test interrupted downloads, changed bytes and a repeat import.
- [ ] **B03** `A03 A04 B01` Create SQLite migrations for sources, snapshots, books, segments, passages and ordered alignment spans. Enforce foreign keys and uniqueness within an edition snapshot. Round-trip a split verse without losing its local order.
- [ ] **B04** `A03 A01` Convert a small USFM example to USJ with USFM Grammar. Preserve source markers. Prove a verse can cross a paragraph, a heading stays separate and text inside a footnote never appears in the verse.
- [ ] **B05** `B02 B04` Inspect actual archive contents and select the three relevant Daniel files by embedded book code. Produce an inventory and a report of unsupported markers. Stop the affected import on ambiguity.
- [ ] **B06** `B03 B05` Import Daniel 3 in a transaction. Retain printed verse labels as strings and reading order separately. A duplicate run changes no counts. A malformed row leaves the previous snapshot readable.
- [ ] **B07** `B06` Map the invocations of all works, angels and heavens to stable passage IDs. Compare the nine mappings to A01. Test that a constant offset fails and that changing edition retains the invocation.
- [ ] **B08** `B03 B04` Store translator notes and cross-references as separate records with exact source locations. Parse ranges and inherited book names. Unresolved targets remain visible in the private report.
- [ ] **B09** `B02 B08` Import the [WEB British note at 2 Maccabees 7:6](https://ebible.org/eng-webbe/2MA07.htm). Recover Deuteronomy 31:21 and 32:36 as two targets of one note. Neither is automatically classified as a quotation.
- [ ] **B10** `A05 B07 B09` **Check.** Rebuild from saved archives without network access. Compare ordered text, nine matches, two note targets, credits and errors. Save the reproducible checks as the baseline for later imports. All matches are still candidates.

## C. Review and publication

Build the approval boundary before inviting agents to suggest large numbers of connections. D and E can meanwhile use local examples.

**How review scales.** An editor can approve a reproducible batch of verbatim imports with a named edition, file hashes, transformation rules, coverage report and recorded exceptions. Isolate mismatches for individual review. Interpretive claims, disputed attributions and liturgical uses require their own evidence and decisions. Never let a batch decision cover later edits.

- [ ] **C01** `A04` Define a small set of directed verbs with examples and counterexamples. Separate “quotes”, “refers to”, “is sung at”, “comments on” and “interprets as”. Document which relationships can be followed backwards and how the label changes.
- [ ] **C02** `B03 C01` Store assertions, evidence, revisions, decisions and withdrawals separately. A revision identifies precise source snapshots and exact wording. Editing either creates a new pending version. Preserve the prior decision history.
- [ ] **C03** `C02` Implement a private review queue with a local command to inspect, revise, decline, defer, approve and withdraw. Show before/after text and source context. Require a decision reason. Keep real review records outside the public repository.
- [ ] **C04** `C02 B01` Build a research task template for Scripture, Fathers and liturgy. Each proposal contains one claim, source location, verb, evidence, alternative explanation and uncertainty. Reject unknown IDs and retain competing proposals.
- [ ] **C05** `C04` Give a verification agent the source and locator first. Record its independent reading before comparing the proposal. Flag missing passages, copied attributions and two indexes repeating one witness.
- [ ] **C06** `C05` Have a critic challenge the strongest claim and the reader-facing wording. Return a specific correction or a reason to reject it. Run one disputed example through revision and fresh verification. Escalate unresolved disagreement to a person.
- [ ] **C07** `A05 C03` Export a new public dataset from an allowlist of approved, rights-cleared revisions. Include only permitted fields, links and credits. Exclude notes, drafts, stale approvals and records linked to a withdrawn endpoint.
- [ ] **C08** `B07 C06` Prepare the [Roman, Byzantine and optional Anglican witnesses](README.md#5-how-to-keep-connections-trustworthy). Identify exact extracts, omissions, office and source. Produce a private review packet for the nine matches and liturgical uses.
- [ ] **C09** `C03 C08` **Human.** Have an editor compare the lines and service references in context. Record decisions on the exact revisions. Resolve or replace rejected evidence before claiming a working Roman and Byzantine route. Preserve any excluded Anglican material as pending.
- [ ] **C10** `B10 C07 C09` **Check.** Export the authorised pilot twice and compare its contents. In a test copy withdraw one link, amend another and insert a private marker. None of the three may survive in the public files, indexes or credits.

## D. The text reader

Make the first complete interaction work in ordinary HTML. The 3D view will reuse the same state and actions.

- [ ] **D01** `A06` Build one selection model for passage, edition, open evidence, active filters and prior selection. Test switching editions, switching views and clearing a filter against a tiny local example.
- [ ] **D02** `D01` Show the chapter in reading order with the chosen verse marked and a way back to its context. Include source, edition and local label. Test narrow screens and enlarged text.
- [ ] **D03** `D02` Implement exact reference and alias lookup before full-text search. Cover “Benedicite”, “Song of the Three”, “Daniel 3” and ambiguous Greek Daniel. Show the chosen edition in results.
- [ ] **D04** `D03` Add phrase search with MiniSearch in a Web Worker. Preserve the original display text. Cancel stale requests. Test “all ye works of the Lord”, punctuation, empty input and no matches.
- [ ] **D05** `D02 C01` Render a grouped list of neighbours and an evidence panel. Show the relationship verb, author or office, location, source link, basis for the claim and credit. Return focus to the item that opened it.
- [ ] **D06** `D01` Encode the selection and route in a versioned URL fragment. Browser Back, Forward, reload and copied links restore the same state under the repository subpath. Unknown IDs give a recovery choice.
- [ ] **D07** `D05 D06` Add a quiet Lectio Divina view. Hide motion and prompts, reveal connections only on request and restore the prior selection on exit. Print the passage, selected trail, references and credits without interface controls.
- [ ] **D08** `D04 D05 D06` Add Playwright coverage for the whole journey with local fixtures. Test keyboard-only navigation, touch-sized controls, visible focus and recovery from a missing file. Include automated accessibility checks.
- [ ] **D09** `D08 C10` Substitute the reviewed Daniel export for fixtures. Verify the angels at 3:58 in Douay–Rheims and 3:59 in Brenton. Use WEB British 3:60 as the independent numbering check. Show an explicit gap if a verified match is absent.
- [ ] **D10** `D07 D09` **Check.** Start from the canticle title, inspect both offices, follow a source, change edition, enter quiet reading, print the references and reopen the link in a fresh browser. Record the result with 3D unavailable.

## E. Cosmos and the first working journey

- [ ] **E01** `A06 C01` Implement the [seven colours, shapes and line styles](README.md#3-the-colours-of-the-stars) as shared design tokens. Include a labelled legend and test it in greyscale. Brightness expresses selection only.
- [ ] **E02** `A05 C01` Precompute deterministic positions for a small graph of passages, people, services and places. Persist coordinates by ID. Adding an isolated item must leave existing positions intact.
- [ ] **E03** `D01 E01 E02` Lazy-load Three.js. Draw the example as batched points with bounded glow. The reader must remain usable while the graphics load, when WebGL fails and after a lost graphics context.
- [ ] **E04** `E03` Add rotation, zoom, fly-to-selection and reset using pointer, touch and keyboard controls. Never capture scrolling or keyboard focus in the reading panel. Reduced motion jumps directly to the destination.
- [ ] **E05** `D05 E04` Link picking and list selection both ways. A focused star reveals nearby labels and labelled lines. Choosing a line opens the same evidence panel as the list. Test overlapping targets and hidden layers.
- [ ] **E06** `D07 E05` Preserve camera position and focus when changing between Cosmos, list and Lectio Divina. On mobile, let the reading sheet expand without obscuring its close or return controls.
- [ ] **E07** `D08 E06` Run a usability critic through Daniel with mouse, keyboard, reduced motion and a phone viewport. Record a concrete failure or observation per path, fix reproducible defects and rerun the same steps.
- [ ] **E08** `D10 E07 A08` Package a deployable pilot under the intended Pages base path. Smoke-test direct links and source credits. Scan built assets for fixture-only IDs and private markers. Keep the preview local until publication is authorised.
- [ ] **E09** `E08` **Human.** Ask a reader to try the journey unaided. Observe where they hesitate, whether they can explain a liturgical connection and whether they find their way back. Retest blockers and retain anonymised findings.
- [ ] **E10** `E09` **Check.** Produce the first releasable build with the Daniel journey passing in map and list modes. Save build instructions, a tested fallback and the known limits. This build becomes the regression reference for every wider collection.

## F. The wider Bible

Expand by book. An import problem in Esther should leave the working Daniel reader intact.

- [ ] **F01** `B05 B03` Inventory every source book and its actual chapter ranges. Keep Greek and Hebrew forms separate. Store titles, aliases, order, inclusion and appendix status per named profile, independently of file availability.
- [ ] **F02** `F01` Prepare the 73-book Catholic profile and one explicitly sourced Eastern Orthodox profile. Account for Esther, Daniel, Esdras, the Prayer of Manasseh, 3 and 4 Maccabees and Psalm 151. Preserve variant names and disputed status.
- [ ] **F03** `F02` **Human.** Review both profiles with readers familiar with the relevant traditions. Resolve discrepancies against the cited edition. Identify unsupported books and local variations in the public coverage record.
- [ ] **F04** `F01 B06 B08` Generalise the importer book by book. Reconcile every source file with an import or a documented exception. Compare inventories before and after reimport. Quarantine malformed passages with a reproducible location.
- [ ] **F05** `F04 B07` Register STEP TVTMS with version, terms and credit. Trial its rules on the Miserere, a split Psalm and the additions to Daniel. Preserve rule conditions, exceptions and source IDs. A rule that contradicts a checked match must raise a review item.
- [ ] **F06** `F04 C07` Produce versioned per-book files and search partitions with a small catalogue. Add a clear path for reviewed edition imports and exceptions. Never infer editorial approval for new interpretations from a text import.
- [ ] **F07** `F02 D04 D06` Build book and chapter navigation, profile selection, dual Psalm labels and side-by-side comparison. Distinguish outside the profile, missing in the edition, awaiting alignment, not indexed and unavailable offline.
- [ ] **F08** `F05 F06 F07` Load only requested chapters and search partitions. Verify that the Miserere opens from either numbering scheme and that a missing match cannot substitute a nearby verse.
- [ ] **F09** `F03 F08 C03` **Human.** Inspect source credits, book inventories, exceptional alignments and representative passages from each collection. Record decisions on exact import revisions. Attach a coverage report flagging any omissions.
- [ ] **F10** `F09 D10` **Check.** Verify complete accounted-for Douay–Rheims and Brenton inventories, correct local labels and working navigation at book boundaries. Run Daniel, Esther, both Miserere references and Psalm 151 against the release dataset.

## G. People, places and references

- [ ] **G01** `B01 C01` Add source records for STEP TIPNR and OpenBible cross-references. Pin versions, identify reference systems and define attribution for transformed rows. Exclude separately licensed verse text and generated biographies.
- [ ] **G02** `G01 B08` Parse OpenBible rows into directed candidates. Preserve ranges and votes. A malformed target or unknown book yields a private diagnostic. Two sources for one pair remain inspectable.
- [ ] **G03** `G01 B03` Import a sample of TIPNR identities and aliases. Keep people, objects and places distinct. Test two people sharing one name and one person with several names. Require evidence before merging records.
- [ ] **G04** `G03` Model alternative locations for one ancient place and show the source for each. If using OpenBible geography, isolate images and separately licensed geometry. The reader must be able to see uncertainty.
- [ ] **G05** `G02 F04 B09` Resolve the two Deuteronomy targets. Keep the editor’s cross-reference distinct from a claim about the brothers’ words. Compare gaps across Wisdom, Sirach, Tobit and Maccabees and queue missing witnesses for research.
- [ ] **G06** `G03 G05 C06` Build a repeatable research run for one underrepresented book. Save proposed, verified, challenged and unresolved counts separately. Show exactly which source generated each candidate.
- [ ] **G07** `G04 G06 C03` **Human.** Review a first set of people, places and links, including the two Maccabees claims. Record the narrowest supported verb. Exclude unsupported cases and explain disagreements in the private log.
- [ ] **G08** `G07 D05 E05 F06` Add entity search, disambiguation, layer filters and reciprocal browsing. Keep the original direction and source visible. Show identical filtered results in the list and starfield.
- [ ] **G09** `G08` **Check.** Find a namesake without merging identities, inspect a disputed location and follow a reviewed deuterocanonical link. Verify that rejected links cannot surface through reverse lookup or search.

## H. The Fathers and Golden Thread

- [ ] **H01** `B01 C01` Record author, work, section, edition, translator, intermediary, rights and citation link for a John 1 homily and a Eucharistic witness. Use BiblIndex for discovery. Keep citation-only records where quotation rights are unclear.
- [ ] **H02** `H01 C02` Build one commentary importer. Distinguish a direct passage from an attribution through the Catena Aurea. Preserve who compiled the extract, who is credited and who translated the words.
- [ ] **H03** `H02 C06` Research John 1 and the route from Exodus 16 through John 6 to the Eucharist. Verify each step separately. Include an example where direct authorship cannot be confirmed and show the weaker label.
- [ ] **H04** `H03` Add a sourced creedal or conciliar witness to the John 1 journey. Identify its wording and scope. Have the critic test whether a later interpretation has been mistaken for the council’s words.
- [ ] **H05** `H04 C03` **Human.** Review the two trails with Catholic and Orthodox perspectives represented. Record differences of interpretation. Permit parallel readings with named witnesses. Keep unverified generalisations private.
- [ ] **H06** `C01 D01` Implement bounded pathfinding in a worker using Graphology or a tested equivalent. Filter before searching. Prefer short, specific, evidenced paths. Break ties deterministically and retain exact relationship IDs.
- [ ] **H07** `H06 D06 E05` Build Golden Thread with two endpoints, a step list, source buttons and a shareable route. Test cycles, identical endpoints, parallel witnesses, hidden intermediaries and no path. Never silently relax filters.
- [ ] **H08** `H05 H07 F06` Add author, work and tradition filters. Explain the role of each witness along both trails. If a link disappears, tell the reader which step is unavailable instead of silently changing the argument.
- [ ] **H09** `D05 C03` Add a correction action that prepares a short report with public record ID, version and disputed claim. Let the reader inspect and choose whether to send. Test that private notes and reading history are omitted.
- [ ] **H10** `H08 H09 G09` **Check.** Complete both journeys from Scripture and in reverse from a witness. A reviewer can distinguish quotation, transmitted attribution, interpretation and doctrine, then identify the exact step to challenge.

## I. Rings, history and the Church year

- [ ] **I01** `E06 F07` Build the Empyrean layout with concentric book rings around Christ. Use the chosen profile’s order. Expand a book into chapters and preserve the selected passage through transitions and reduced motion.
- [ ] **I02** `I01 F08` Scale the rendering by grouping distant stars, loading nearby labels and releasing unused geometry. Test repeated view changes at full corpus size. Confirm the nearby list still matches the visible selection.
- [ ] **I03** `C01 A05` Define historical events and reception history separately. Represent approximate ranges, unknown dates, alternative chronologies and cited sources. No unknown date may become a precise point by default.
- [ ] **I04** `I03 H03` Build History with a textual chronology and a visual timeline. Follow a passage into later commentary. Verify that the date of an event cannot be mistaken for the date of a manuscript or sermon.
- [ ] **I05** `C08 F02` Define a calendar record with rite, jurisdiction, calendar basis, cycle, feast, service, source and reading ranges. Choose named Roman and Byzantine examples. Keep Anglican comparisons optional.
- [ ] **I06** `I05` Prepare one fixed and one movable observance for each selected use from documented readings. State supported cycles explicitly. Test a date outside coverage, overlapping observances and a reading with omitted verses.
- [ ] **I07** `I06 D06` Build Liturgical Year with a calendar selector, feast list and service detail. Return from a reading to the same observance. Distinguish two rites celebrating a feast on different dates.
- [ ] **I08** `I04 I07 C03` **Human.** Check the historical ranges, feast assignments, calendar labels and liturgical permissions against the named sources. Include only the reviewed examples in the build and display the bounds of coverage.
- [ ] **I09** `I02 I08 H08` Preserve passage, edition, permitted filters, evidence and route across all six views. If a selected passage lacks an entry in a view, explain why and retain the return path.
- [ ] **I10** `I09` **Check.** Start at a feast, open its reading, view its historical reception, change layout and share the exact route. Repeat without graphics. Open an unsupported date and verify no invented reading appears.

## J. Languages, audio and offline reading

- [ ] **J01** `B01 A05` Register one Hebrew, Greek New Testament, Greek Septuagint and Latin sample. Check the text, token annotations and derivative rights separately. Choose a documented example for each layer and a citation-only fallback.
- [ ] **J02** `J01 B03` Import original spellings, token order, lemma identifiers and cited senses where available. Store search forms separately. Round-trip Hebrew pointing, Greek accents and Latin punctuation without changing the display text.
- [ ] **J03** `J02 D04` Add a word inspector with right-to-left support, optional accent-insensitive search and links to actual occurrences. Test a word with multiple senses and a translation with no reliable word alignment.
- [ ] **J04** `B01 D02` Prepare a short, explicitly reusable recording with a documented text, credit, permission and transcript. Build user-initiated playback, pause and a visible text fallback. No autoplay or dependency on audio for navigation.
- [ ] **J05** `J03 J04 C03` **Human.** Verify the examples against the named editions and the recording against the transcript. Check redistribution and offline rights. If a recording cannot be cleared, keep its task open and continue testing with local synthetic audio.
- [ ] **J06** `A06 D06` Store bookmarks, reading preferences and last selection in IndexedDB with a schema version. Test clearing data, disabled storage and migration. Keep reading history off shared URLs.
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
| Source or terms change | B02, F04, C03, C07, K02 | Affected records reviewed, re-credited or withdrawn |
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

Keep live claims and blockers here. Move completed details to the relevant PR or test record, leaving the latest useful resume point. Never include personal information or private evidence.

| ID | State | Owner and files | Evidence or blocker | Next action |
| --- | --- | --- | --- | --- |
| A01 | Available | Unclaimed | [Daniel 3 comparison](README.md#5-how-to-keep-connections-trustworthy) | Capture the nine expected labels and three source URLs |
