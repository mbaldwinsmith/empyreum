# Scripture alpha · 23 December 2026

The project owner initially authorised publication of the three registered English editions on the Empyreum GitHub Pages site, subject to attribution and source integrity checks. The table below identifies the text batches covered by that first decision. The [online extension](#online-extension--23-december-2026) has separate approval. Neither decision certifies a human reading of every verse or authorises later revisions or the v1 release.

| Edition and source notice | Books | Chapters | Running texts | Note-only addresses |
| --- | ---: | ---: | ---: | ---: |
| [Douay–Rheims American Edition, 1899](https://ebible.org/bible/details.php?id=engDRA) | 73 | 1,334 | 35,811 | 0 |
| [Brenton English Septuagint, 1851](https://ebible.org/bible/details.php?id=eng-Brenton) | 52 | 1,104 | 28,615 | 1 |
| [World English Bible British Edition with Deuterocanon](https://ebible.org/eng-webbe/copyright.htm) | 81 | 1,402 | 38,029 | 29 |

The three notices checked on 23 December identify the texts as public domain. Preserve attribution to eBible.org, the translators and each edition. The World English Bible name is a trademark. Preserve its wording. The inventory counts the publisher’s books in each file, including variant forms, without asserting a single canon.

The [register](../editions.json) pins the pairs of USFM and USFX archives from 22 December. Both projections must agree on all verse labels and running text after whitespace and layout processing. See the [import procedure](../../DEVELOPING.md#import-and-check-the-private-catalogue). Standalone English downloads exclude footnotes, cross-references and editorial material. Empty verse markers retain their number with an explicit gap notice outside phrase search. The 42 previously logged differences between note origin labels remain outside this release.

The three binary `.ids` files are ordered sequences of previously allocated 16-byte UUIDs from the initial study edition, one per address in export order. They contain no text, bookmarks or evidence. [release.json](release.json) pins the identity, labels, order, book aliases, text and attribution together with the exact snapshot. Its digest covers the projected edition serialised as compact, key-sorted UTF-8 JSON. The packaging command refuses any mismatch. Never carry the sequence over to a changed source by position. Reconcile changes and obtain a new decision first.

## Online extension · 23 December 2026

The owner explicitly authorised public GitHub Pages deployment of all four language editions and their search indexes, the first Greek–Latin word pair in John 1:1, nine Daniel parallel addresses and 553 publisher references. The decision covers the [tested revision](https://github.com/mbaldwinsmith/empyreum/commit/fe8dc4e16197071f90dd979ad0bd92745b054e84) and its exact data pins. The standalone English downloads remain text-only. Private research packets, note bodies, commentary and unverified claims stay excluded. Scholarly review and the liturgical decisions in C09 remain open.

- [Language releases](words.json) bind the four registered witnesses to five fixed inputs, tokenisation versions, index modes, coverage and one manifest digest. Each pack carries the [source credits and licences](../languages.json). Preserve those notices, indicate changes and retain the applicable share-alike terms for adapted data. The MIT code licence does not cover the imported texts and annotations.
- The one word comparison pairs the first λόγος with the first Verbum in the opening clause of John 1:1. The original pilot stored an illustrative local pair. This release checks the actual source forms and binds the comparison to their exact occurrence IDs. No other pairing is inferred.
- [Connection scope](connections.json) pins the nine registered parallel addresses by snapshot and segment, plus 553 direct publisher tags covering 773 directed pairs in WEB British. Only structured tags with an origin, consistent numbering and complete running-text endpoints are eligible. Follow the publisher citation to check the reading. These are navigation aids, with no assertion of quotation or doctrinal interpretation. Inherited addresses, list continuations, gaps and unparsed references stay out.
- The online map shows Scripture, individual verses and their publisher references. Other layers appear in the legend for orientation. New snapshots or changes to the approved data require renewed review. Never update a digest merely to make a build pass.

## Online reading guide · 26 December 2026

The owner reviewed and accepted both profile tables and the twelve individually identified proposals from the two guided readings. The [release record](guide-release.json) identifies the exact revisions. Public [guide data](guide.json) contains the summaries, passage links, bibliographic credits and the Catholic USCCB and Orthodox Liturgical English Bible profiles. The latter follows the cited edition and leaves local differences visible. No additional reviewer identities, denominational endorsements or permission to reproduce whole commentaries are implied.

The comparison pilot records 207 groups of checked textual correspondences. [STEP Bible](https://STEPBible.github.io/STEPBible-Data) data created by www.STEPBible.org based on work at Tyndale House Cambridge, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Selected numbering rules were compared with the supplied editions and adapted to preserve grouped verse boundaries. See [exceptions and attribution](../../dev/README.md#reading-guide-and-numbering-trial). The reader does not apply unverified STEP rules to other passages. The English offline files retain their original text-only scope.

## OpenBible network · 26 December 2026

The owner requested reconciliation and visualisation of the 344,799 source cross-references, including book and chapter connections. This [batch](network.json) exposes attributable navigation suggestions in the online constellation. It supplies no independent judgement about quotations, textual equivalence or doctrine. The original publisher layer stays separate. The online network is omitted from standalone downloads.

Cross references from [OpenBible.info](https://www.openbible.info/labs/cross-references/) (CC BY), archived 21 December 2026. We retain source line, direction, endpoints and votes. We split ranges for lookup and group by neighbour, without importing Bible wording or ranking by votes. [STEPBible data](https://STEPBible.github.io/STEPBible-Data) created by www.STEPBible.org based on work at Tyndale House Cambridge ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The initial pass used chapters on either side of the 22,874 expanded TVTMS rules as cautions. The [second pass](#edition-routing-and-deuterocanonical-notes) operates on individual addresses and complete ranges. See [source pins](../discovery.json) and [numbering pins](../numbering.json).

- Before the cross-book pass, 344,781 rows formed 3,971 directed book groups. These include 80,123 rows within a book. The other 264,658 rows span 2,036 distinct pairs of books when counting each pair once in either direction. Each edition displays only books it contains. The source covers 66 books, leaving the Deuterocanon outside this layer.
- 18 target ranges span books. The [third pass](#cross-book-ranges-and-constellation-layers) now includes them. For example, line 30,650 spans the end of Leviticus and the beginning of Numbers.
- The first pass found 145,732 distinct navigable rows. The 199,049 remaining book-only rows went through the second pass below. The following table preserves the initial baseline for comparison.

| Edition | Readable rows | Numbering review | Absent book | Irregular chapter | Missing label | Note only | Cross-book target |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Douay–Rheims | 145,649 | 199,029 | 0 | 0 | 103 | 0 | 18 |
| Brenton | 59,337 | 113,351 | 148,018 | 23,674 | 399 | 2 | 18 |
| WEB British | 145,732 | 199,049 | 0 | 0 | 0 | 0 | 18 |

### Edition routing and Deuterocanonical notes

The owner requested the remaining 199,049 source references and wider Deuterocanonical coverage. The [v2 digest](https://github.com/mbaldwinsmith/empyreum/blob/e65208e716ea2795d3c39bc6c42d880a4d041630/sources/alpha/network.json) covers source navigation only. No interpretive claim or human review decision is implied.

In v2, **344,781 of 344,799 source rows** had a readable location in at least one edition. The 199,049 additional rows include 52,769 touching the Psalms. The 18 cross-book targets were outside that projection. Eligibility counts overlap, as each row can have several routes.

| Edition | Navigable | Numbering or range review | Missing book | Cross-book target |
| --- | ---: | ---: | ---: | ---: |
| Douay–Rheims | 294,505 | 50,276 | 0 | 18 |
| Brenton | 96,608 | 79,077 | 169,096 | 18 |
| WEB British | 344,725 | 56 | 0 | 18 |

The [numbering profile](navigation.json) records the exceptions and supporting evidence. The OpenBible archive supplies addresses in all 1,189 chapters. Its highest observed numbers agree with the final labels in WEB British in 1,186 chapters. The doxology moves from Romans 16:25–27 to 14:24–26. The final greetings share 3 John 14. The two motives in Philippians 1:16–17 occur in opposite orders. We keep the original reference, show the destination and withhold any range whose members cannot be followed in order. Check the shore clause across Revelation 12–13 in context.

Of the 56 rows unavailable in WEB British, 41 contain blank slots in Acts or Luke and 15 encounter the Philippians reversal. Douay–Rheims supplies the necessary complete ranges. Targeted checks included the accusation at Jeremiah 37:12 and Egypt and Ethiopia at Psalm 67:32. See [technical checks](../../dev/README.md#second-pass-checks). A readable location gives no assurance that wording, divisions or meaning agree.

**WEB British publisher notes.** The [supplement](continuations.json) records 23 additional targets from 18 notes. We extracted literal locators, resolved continued lists and carried names forward only in specific checked notes. No extension is inferred from “etc.”. The two Daniel heading references still lack an anchored verse. Printed targets remain as issued, including 2 Maccabees 12:35 pointing to 1 Maccabees 5:65. The possible Marisa variant in the following verse deserves separate review.

| Source book in WEB British | Reference parts |
| --- | ---: |
| 1 and 2 Maccabees | 64 and 34 |
| 1 and 2 Esdras | 31 and 4 |
| Wisdom of Solomon | 7 |
| Tobit | 4 |
| Judith and Sirach | 3 each |
| Baruch | 2 |
| Greek Esther | 1 |

These ten books in the wider inventory yield 153 reference parts, 166 directed verse pairs and 165 distinct pairs. Two notes refer from 1 Maccabees 1:54 to 1:59. Book groupings use 39 directed pairs including internal links. The selection of these books follows publisher coverage. Catholic and Orthodox inventories differ. There are still no anchored publisher references for 3 or 4 Maccabees in this layer. All extra references open in [WEB British via eBible.org](https://ebible.org/eng-webbe/), including those discovered from another edition’s book sky.

### Cross-book ranges and constellation layers

The [v3 release](network.json) covers **344,799 distinct OpenBible source lines**. Each of the remaining 18 ranges crosses exactly one adjacent boundary in the source inventory. The two parts share one source line, vote count, original address and correction target. There are 344,817 contributions to 3,971 directed book groups. Never sum those contributions to count source citations.

WEB British supplies the new routes, including the combined final greetings in 3 John 14. The resulting edition totals overlap. WEB British has 344,743 readable lines, Douay–Rheims 294,505 and Brenton 96,608. All 56 WEB British gaps still have an alternative in Douay–Rheims. The added routes confer no new cross-edition alignments.

The [layer register](layers.json) specifies literal, case-sensitive searches across all three pinned editions. The [guide release](guide-release.json) pins the output. Totals below count a verse once per search and edition.

| Layer | Searches | Matched readings |
| --- | ---: | ---: |
| Figures | 16 | 355 |
| Shared wording | 17 | 107 |
| Liturgy | 3 | 9 |

These are separate from publisher references. Independent readings checked the baptismal formula, the two Marys, the sons of Zebedee and shared wording in 3 and 4 Maccabees. In WEB British compare 3 Maccabees 6:6 with Greek Daniel 3:50, and 4 Maccabees 18:17 with Ezekiel 37:3. Context matters. In 4 Maccabees 18 the mother recalls the father’s instruction. A phrase match cannot establish the speaker, dependence, historical identity or a specific rite. No new interpretive claims or TIPNR entries were published. G07 remains open.

Patristics and Tradition point only to the twelve existing guide revisions, with five in the patristic selection including the Catena’s attributed excerpt. Author or source identifies the work consulted. In particular the OCA supplies the English creed text and Aquinas compiles the Catena. Read the individual card for the attribution.

### Fathers and Tradition metadata

On 26 December 2026 the owner approved publishing the exact [reviewed batch](reception-release.json) as citation metadata and external source links. The scope allows readers to locate and compare witnesses while retaining missing work labels, intermediary attributions and unresolved addresses. The decision excludes quotation fields, inferred theology, attribution judgements, automatic verse equivalences and liturgical assignments. New revisions require a new decision.

Credit [SermonIndex, Early Church Fathers · Scripture Citation Index](https://huggingface.co/datasets/sermonindex/early-church-fathers) (2026), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Empyreum groups entries by reference, omits quotation fields, marks two contaminated work labels unconfirmed and adds same-address jumps to WEB British. The other bibliography links identify their providers. [Sources and exception checks](../../dev/README.md#fathers-and-tradition-import).

The approved file is gzip-compressed in Git to keep the private inputs out of the deployment job. After reproducing the private build, check that the decompressed bytes match the accepted digest. From the repository root with Python 3.12 run

```sh
python3 - <<'PY'
from pathlib import Path
import gzip, hashlib, json
root = Path("sources/alpha")
data = gzip.decompress((root / "reception.json.gz").read_bytes())
assert data == Path(".local/fathers/reception.json").read_bytes()
assert hashlib.sha256(data).hexdigest() == json.loads((root / "reception-release.json").read_bytes())["accepted"]
PY
```

The site serves a separate hash-named JSON asset. The published guide cards, private audit database and reading copies remain separate. A withdrawn or altered release fails the build. Remove the release and its discovery links together when withdrawing a live batch, then verify the replacement deployment.

## History and patristic texts

On 26 December 2026 the owner confirmed checking the sources and content and approved integration of the [H16 batch](history-release.json) in the public reader. The decision covers public reading, downloading the selected text data, local search, historical context and links by printed address for this exact projection. It preserves the stated limits on attribution, the abridged Psalm selections and uncertain dates. It grants no approval for new translations, interpretations, excluded files or disputed jumps.

The [register](../history.json) identifies the 29 series, English translation credits, dates and digital witnesses. [Historical Christian Faith](https://github.com/HistoricalChristianFaith/Writings-Database/tree/918777ebb8ab0973235d00d163488bc853e161d0) identifies the historical texts as public domain. CCEL XML is used only for comparison. Retain credits and source links. The code licence does not cover third-party texts. See [method and exceptions](../../dev/README.md#history-and-full-text-review).

The release archive contains only the approved JSON. Verify the uncompressed SHA-256 against both the decision and the reader pin. Directory and individual files are derived from those exact bytes. The staged check reconstructs the entire projection and resolves all 528 jumps. An altered batch, missing decision or withdrawn digest stops packaging. To withdraw a batch, disable its release in the build and reader, remove its public data and redeploy the checked site. Previously downloaded copies cannot be recalled.
