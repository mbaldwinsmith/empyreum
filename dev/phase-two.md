# Word study · J01–J03

Review branch, 29 December 2026. The reader expands existing grammar, offers citation links and filters by reviewed word alignment. A separate local preview adds proposed sense comparisons. No new alignment, translation, dictionary database or audio is included.

## Evidence and rights

The edition records in [the source register](../sources/languages.json) and the word release govern the text, annotations and derived indexes separately. The inspector preserves the source code alongside expanded labels.

- Hebrew and Aramaic use the public domain WLC text and attributed OSHB annotation under CC BY 4.0. Labels follow the [Open Scriptures code table](https://hb.openscriptures.org/parsing/HebrewMorphologyCodes.html). The language governs every attached part. Unknown features stay unspecified. A numeric component can link to a Brown–Driver–Briggs entry group. The number does not identify a particular contextual meaning.
- The SBL text and MorphGNT analysis retain their separate credits, CC BY 4.0 and CC BY-SA 3.0 respectively. MorphGNT analysis and any adaptations remain under the latter terms. A competing editorial parse never replaces a source analysis.
- Swete Greek data remain under CC BY-SA 4.0, separate from the code licence. Preserve that licence on adaptations. Clementine text retains its public domain module credit. Neither pack supplies grammatical analysis. Contextual readings are editorial.
- References are links opened by the reader. No external dictionary definitions or commentary are bundled or cached. Outside sources require connectivity. Source terms, edition stamps, spellings and positions accompany the private proposals. Recheck these and record each decision before any integration. Any changed wording or source requires fresh review.

## Verification

The OSHB scan expanded all 3,464 distinct codes in 306,785 analysis rows. Of those rows, 300,007 contain a usable dictionary number. This measures code coverage and link eligibility. It cannot verify every external destination or interpretation. No unreviewed translation was inferred.

The local rehearsal reused the deployed language, reference and history data and rebuilt the shell, reading collections and offline library. Only assets, the root page, three portable readers and the offline index, versions and worker changed against the previous main build. Reviewed section hashes are in the release policy. The 108 web tests, type check, production build, 16 publication checks, release packaging and the 390 and 1200 pixel core reader journeys passed.

Use the normal packaged site before release metadata is added. Supply the private packet outside the checkout. Never publish the preview directory. The release policy rejects its modified root page.

```sh
node dev/check-morphology.mjs "$site"
preview=$(mktemp -d)
python dev/preview-notes.py "$packet" "$site" --preview "$preview/empyreum"
python -m http.server 4392 --bind 127.0.0.1 --directory "$preview"
```

From a second terminal with the same site and packet variables, run the following checks with Playwright and Chromium.

```sh
python dev/check-notes.py "$packet" "$site"
python dev/check-words.py --words-only
```

All 13 occurrence routes passed at 320, 393 and 1366 pixels. The regression journey passed at 320, 375 and 1200 pixels. Checks included stale IDs, spelling, stamps and positions, Latin punctuation, a missing alignment, a competing parse, sense and book filters, reopening an example and keyboard return. These are browser simulations. Human editorial decisions, verification on the integration branch and public deployment remain outstanding. J04 needs a separately cleared human recording.
