# Testing search on constrained devices

Run `python web/tests/search_access.py http://localhost:4173/empyreum/` against an assembled Pages build after installing the web dependencies and Python Playwright. Set CHROMIUM for a local executable. Each case uses a fresh browser context.

## 28 December 2026

The Chromium trial used the approved collection of 1,897 writing units. The query `in:text bread AND wine -water` returned 42 paragraphs across 37 units in each case.

| Condition | Archives saved |
| --- | ---: |
| Normal storage | 3 |
| 2,000,000 byte quota | 1 |
| 1,024 byte quota | 0 |
| Simulated QuotaExceededError during put | 0 |
| Missing object store or blocked upgrade | 0 |

The quota override in the test browser changed its estimate but still allowed writes. Search checks the estimated space before a save and also handles a failed transaction. In a separate test a second search reused all three archives. The estimate is advisory. Storage costs depend on compression and browser overhead. A saved archive includes works beyond any writer filter. Delete local index clears the archive records. The catalogues and application are still required.

The automated accessibility check covers the search dialog at 320 CSS pixels, language results, the Catena and paragraph results. It checks for horizontal overflow and runs axe. Keyboard checks exercise cancellation, completion and returning to the opener. The full-text exercise includes forced colours and reduced motion. These checks cannot establish screen reader usability or WCAG conformance.

## Physical device checks still needed

Use TalkBack on Android and VoiceOver on iOS. Check that result counts are announced once, that Hebrew is read in context and that More reaches the next result. Check zoom, a software keyboard, high contrast, switching away during indexing and reopening the search. On a device already low on space, verify the saving warning, result counts and deletion. Avoid filling a device deliberately. Record browser, assistive technology, storage condition and any difference from the expected results.
