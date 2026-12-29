# Reviewed connections in Cosmos

G08, H10 and I09 · 27 December 2026 · web/src/connections.ts, layers.ts, atlas.ts and main.ts, pipeline/empyreum/cosmos_release.py, sources/alpha/cosmos*.json and pipeline/verify_alpha.py.

## What a connection means

Each star names one editorial claim. Its separate suggested readings are an invitation to compare passages. A link alone makes no claim of quotation, transmission or consensus. Related connections are navigation aids. A reciprocal link does not reverse a family relationship. The study passages use WEB British printed addresses and cannot be joined across editions by verse number.

The online projection has 341 records and 668 ranges. An optional figure ID attaches the first range to that figure’s map. The same connection supplies the evidence in both views. The source list uses a version, edition, snapshot and items. Each item has a stable handle, full editorial revision, group, subject kind, category, title, claim, source locator, optional context, related handles and reading tuples (label, book code, chapter, start and end). The builder resolves endpoints to the exact edition. The reader receives a route plus the entire sequence of segment IDs so that an interior verse can find the connection. Optional writing digests point to the approved archive. Each optional word span contains labelled routes to one named source revision.

## Devotional titles

The [name list](../web/src/saints.v1.json) is a display convention for the current catalogue. Use **St** for an identified saint honoured in an Eastern or Western tradition, including saints whose veneration predates formal canonisation. Use **The Blessed Virgin Mary** for her profile. A title describes the person. It makes no additional claim about authorship or agreement between churches.

Check biblical names against the [Orthodox commemoration of the ancestors of Christ](https://www.oca.org/saints/lives/2005/12/18/81-sunday-before-the-nativity). Examples of particular witnesses include [St Jacob of Serugh](https://syriacpatriarchate.org/2021/02/patriarchal-encyclical-1500-years-of-mor-jacob-of-serugh/), [St Hesychius of Jerusalem](https://www.oca.org/saints/lives/2018/03/28/100935-saint-hesychios-the-presbyter-of-jerusalem), [St Isaac of Nineveh](https://www.vatican.va/content/francesco/en/speeches/2024/november/documents/20241109-patriarca-chiesa-assira.html) and [St John of Dalyatha](https://copticarch.ca/who-is-the-spiritual-elder/).

Keep titles out of biblical addresses, literal name matches, source transcriptions, historical work titles and machine identifiers. Keep Pseudo- names, disputed attributions and anonymous works distinct. Before extending the list, check the author, namesakes and short forms in the affected copy. Test bare and titled queries, the verse return journey and the original collection key. The list is selective and requires review when new material is added.

## Mary and the Ark

The four patristic readings belong to Mary’s Tradition branch. Each identifies its author in the citation and links to the existing typology entry **Mary, the living Ark**. The catalogue derives the return links from collection membership. A reading appears once on Mary’s map even when it shares a passage with her Scripture tab. The Fathers and Tradition layers use the same records.

Jacob compares the two gestures. Maximus supplies one witness even where transmitted under Ambrose. Hesychius reads Psalm 132:8 (131:8 in the Septuagint and Douay–Rheims) in light of Bethlehem. John of Damascus preaches on the Dormition. Keep biblical settings, patristic readings and editorial parallels distinct. Use [the Ark journey test](../web/tests/marian_ark.py) against staged Pages to check all fourteen ranges and their return routes.

## Sources and permitted scope

* Use editorial descriptions and citations only for the external patristic texts. The linked editions have their own credits. The integrated historical readings retain the H16 and H19 credits and conditions. See [source decisions](../sources/alpha/README.md).
* USCCB, Orthodox Church in America and Church of England examples identify dates, services, selections and alternatives. Do not import their translated Bible text, liturgical wording or calendar databases under this decision. Consult [USCCB permissions](https://www.usccb.org/committees/divine-worship/policies/copyright-permissions-requirements), the [OCA notice](https://www.oca.org/readings/daily/2027/05/02) and the [Church of England guide](https://www.churchofengland.org/sites/default/files/2026-09/a-brief-guide-to-liturgical-copyright-4th-ed-2024_4.pdf).
* Word comparisons refer to selected forms in the [language register](../sources/languages.json). The OSHB slash represents segmentation. Normalised Greek comparison spelling differs from Swete’s opening capitals. Preserve credits for WLC and OSHB, Swete and First1KGreek, Holmes and the SBLGNT, MorphGNT and the Clementine Vulgate. Consult the register for the distinct text and annotation licences. No new annotation or corpus is distributed.
* Offline distribution of these connection records is outside this release. The checked stand-alone editions remain separate.

## Checks and withdrawal

Run `python dev/check-connections.py` for synthetic checks. The Pages run also checks the staged projection against actual Scripture segments, approved writings, word routes, positions and source forms. Keep the independent readings, critiques and human decisions outside the public repository. Confirm the exact claim revision before adding an item. Update the release digest only for a reviewed projection. To withdraw a record, remove it and all related handles, mark its full revision withdrawn and rebuild. Update the staged inventory assertions for any new selection. Do not replace a missing link with another reading.

Check the live route `?view=connections` with both the list and the graphic. Follow a reading, use References to find the original star, and open its Details again. Also check a credited text, two identically named people and a word comparison. Wider identity coverage, all-view route preservation and other editorial batches remain independent tasks.

## Following the Word

On 27 December 2026 the owner approved 43 individually versioned additions and separately authorised import of the complete Robertson translation of Athanasius, *On the Incarnation of the Word*. The 57 sections form one searchable work. The release uses *Nicene and Post-Nicene Fathers*, second series, volume 4, 1892, edited by Philip Schaff and Henry Wace. See the [CCEL public domain record](https://ccel.org/s/schaff/npnf204/cache/npnf204.html3) and the [Historical Christian Faith transcription](https://github.com/HistoricalChristianFaith/Writings-Database/blob/918777ebb8ab0973235d00d163488bc853e161d0/Athanasius%20of%20Alexandria/On%20the%20Incarnation%20of%20the%20Word.html).

Run `python dev/import-incarnation.py path/to/transcription.html` with that pinned HTML file. Compare the resulting digest to web/src/incarnation.json. The importer strips editorial headings, translation links, markup and 160 note references, separates §§4–5, retains §40.8 and stores numbered paragraphs. Comparison across all 57 CCEL sections found no missing prose. The final number in §5 differs and §54.3 has a [variant reading](https://katholikon.org/athanasius/on-the-incarnation-of-the-word/54). Preserve the source and label variants. Footnote 347 in CCEL is editorial. Only the online reader loads this edition.

The six Greek entries adapt [Jeffrey Dodson’s public-domain lexicon](https://github.com/biblicalhumanities/Dodson-Greek-Lexicon), dodson.csv blob 7a729b69688f3bf88ea54b7f79405359dbaa6b82. They show possible senses only for matching SBLGNT lemmas. The existing Greek edition and morphology credits still apply. Keep calendar comparisons as addresses and links. Preserve the Anglican alternatives, the discontinuous OCA Pentecost reading and the scope of each dated listing. All calendar routes are derived from reviewed WEB British ranges.

## Patristic readings · 28 December 2026

The existing Eucharist and New Eve entries serve as collection roots for E01–E54 and M01–M22. Each reading has a reviewed revision, a theme, a citation with edition, and a scope note. The seven overlaps point back to the earlier entries. Shared themes and neighbouring readings provide navigation, without asserting that one author borrowed from another. The links to Scripture include editorial parallels. Neither patristic consensus nor a direct quotation follows from inclusion. The private search phrases, checks and decisions remain outside the release.

The next 175 approved readings bring the total to 251. New Adam (A) has a navigation entry linked to New Eve. Baptism (B) opens under Living Water, Divine Wisdom (W) under The Word, The Bride (R) under The Divine Bridegroom and Sacred Hospitality (H) under Divine Hospitality. The Temple (T), Theosis (D) and Tree of Life (L) use their existing entries. The 23 review paths supply neighbouring links, including five paths across collections.

## 29 December · Reviewed witnesses

The [decision register](../sources/alpha/decisions-29.json) binds each private packet to its accepted codes and identifies the approved source revisions. [Reader records](../sources/alpha/witnesses-29.json) are projected by the release builder. Their initial revision hashes cover the sorted compact UTF-8 JSON fields before routing IDs and related links are added. Changing the file also expires the batch digest. Add a revision to the register’s withdrawn list to exclude it and its incoming links when rebuilding. The publications retain their own wording and identifiers.

In Reviewed connections filter by People, Places, Publisher references, Verbal echo, Patristic interpretation or Liturgical use. The same filtered records feed the selector and map. The two apostles named James remain distinct. Emmaus opens alternative proposals with no selected modern site. A reverse journey preserves the evidence direction. The paragraph field counts from one in the reviewed English transcription. It is independent of the printed section number. The four Gospel witnesses link back from their writings. The liturgical references describe uses of Daniel with their own numbering. The linked WEB British text is a reading aid.

For C10, build a fresh web shell and run `python check_collections.py --store /path/to/import` from pipeline before packaging. This checks the English reading collections independently of optional network assets. Run pytest including test_updates, test_review and test_witnesses to exercise incremental input changes, approval expiry and reverse-link withdrawal. For G09 and H10 run `python web/tests/reviewed_routes.py http://localhost:4173/empyreum/` on the packaged reader. Correction previews remain local.
