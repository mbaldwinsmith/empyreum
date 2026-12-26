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

Cross references from [OpenBible.info](https://www.openbible.info/labs/cross-references/) (CC BY), archived 21 December 2026. We retain source line, direction, endpoints and votes. We split ranges for lookup and group by neighbour, without importing Bible wording or ranking by votes. [STEPBible data](https://STEPBible.github.io/STEPBible-Data) created by www.STEPBible.org based on work at Tyndale House Cambridge ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). We use chapters on either side of the 22,874 expanded TVTMS rules as cautions. See [source pins](../discovery.json) and [numbering pins](../numbering.json).

- 344,781 rows form 3,971 directed book groups. These include 80,123 rows within a book. The other 264,658 rows span 2,036 distinct pairs of books when counting each pair once in either direction. Each edition displays only books it contains. The source covers 66 books, leaving the Deuterocanon outside this layer.
- 18 target ranges span books. All remain in the audit and are withheld from the map. For example, line 30,650 spans the end of Leviticus and the beginning of Numbers.
- 145,732 distinct rows have complete readable addresses in one or more editions. The edition counts overlap. A further 199,049 are book-only. Chapter and verse links require matching labels across the entire range, excluding cautioned chapters, broken sequences, gaps and note-only addresses. A matching address can still differ in sense. Never infer a verse offset or a translation from it.

| Edition | Readable rows | Numbering review | Absent book | Irregular chapter | Missing label | Note only | Cross-book target |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Douay–Rheims | 145,649 | 199,029 | 0 | 0 | 103 | 0 | 18 |
| Brenton | 59,337 | 113,351 | 148,018 | 23,674 | 399 | 2 | 18 |
| WEB British | 145,732 | 199,049 | 0 | 0 | 0 | 0 | 18 |
