# Scripture alpha · 23 December 2026

The project owner authorised publication of the three registered English editions on the Empyreum GitHub Pages site, subject to attribution and source integrity checks. This record identifies the exact text batches covered by that instruction. It does not certify a human reading of each verse, authorise later revisions, or confer approval on notes, links, parallel passages, commentary or the v1 release.

| Edition and source notice | Books | Chapters | Running texts | Note-only addresses |
| --- | ---: | ---: | ---: | ---: |
| [Douay–Rheims American Edition, 1899](https://ebible.org/bible/details.php?id=engDRA) | 73 | 1,334 | 35,811 | 0 |
| [Brenton English Septuagint, 1851](https://ebible.org/bible/details.php?id=eng-Brenton) | 52 | 1,104 | 28,615 | 1 |
| [World English Bible British Edition with Deuterocanon](https://ebible.org/eng-webbe/copyright.htm) | 81 | 1,402 | 38,029 | 29 |

The three notices checked on 23 December identify the texts as public domain. Preserve attribution to eBible.org, the translators and each edition. The World English Bible name is a trademark. Preserve its wording. The inventory counts the publisher’s books in each file, including variant forms, without asserting a single canon.

The [register](../editions.json) pins the pairs of USFM and USFX archives from 22 December. Both projections must agree on all verse labels and running text after whitespace and layout processing. See the [import procedure](../../DEVELOPING.md#import-and-check-the-private-catalogue). Footnotes, cross-references and editorial material are excluded. Empty verse markers retain their number with an explicit gap notice outside phrase search. The 42 previously logged differences between note origin labels remain outside this release.

The three binary `.ids` files are ordered sequences of previously allocated 16-byte UUIDs from the initial study edition, one per address in export order. They contain no text, bookmarks or evidence. [release.json](release.json) pins the identity, labels, order, book aliases, text and attribution together with the exact snapshot. Its digest covers the projected edition serialised as compact, key-sorted UTF-8 JSON. The packaging command refuses any mismatch. Never carry the sequence over to a changed source by position. Reconcile changes and obtain a new decision first.
