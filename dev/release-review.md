# Empyreum · Phase 4 review

29 December 2026 · Rehearsal only. Use this report only with the matching publication policy.

Policy SHA-256 `9bd011dd0e8230dc788be01f66e6a20a533ca276226c0f04c7f5d02026c1159f`

Home page SHA-256 `32470b2e809cfcf9dcf5adddbb6573975d65af2d66ae7a2117ef1ce12a73aa70`

## What changed

- Two open readers could each confirm a save while the second silently erased the first. Changes to different notes, saved connections and recent places now use the latest stored collection in a single transaction. Export reads a consistent snapshot. An open panel may need reopening to show another tab's changes. Editing the *same* note in two places still uses the last save.
- The spoken names of Hebrew word buttons now start with the displayed spelling. Source tokens still retain their original separators.
- Fathers now names the comparison edition used for reviewed readings and warns about numbering. An outdated release of that edition receives a separate warning.
- The rollback test selects the intended edition by its download identity and withdraws only the affected trail. Figure checks now expect 65 Marian and 127 Christ references where applicable. Earlier assertions used superseded counts.

## Evidence and limits

The rehearsal started from the text-only release `89a7515b35b988d40ca7cbc15d4b87fd13920de9`. Two builds of the reader and offline editions using the reconciled local Scripture catalogue and unchanged, verified production research files produced identical site trees. A fresh upstream acquisition and the integration workflow remain separate checks.

Linux x86-64, shared Xeon Platinum 8573C, Node 24.24.0, Chromium 133.0.6943.0. Browser widths include 320 through 1366 CSS pixels. Touch, throttling and software WebGL are simulations. The pipeline passed 81 tests, the staged production site passed 17 validation checks, the web suite passed 108 tests and typechecking, and 14 offline checks and four packaging safeguards passed.

| Journey | Evidence |
| --- | --- |
| Genesis and John | Hebrew, Greek and Latin word lookup and return, accessible names and rejection of changed note pins. |
| Catalogue changes | Swapped Daniel for Exodus in a disposable catalogue, checked the data-defined trail and reopened a printed reference. |
| Imported books | Reconciled all 73 Douay–Rheims, 52 Brenton and 81 WEB British book entries. Checked exclusions, repeat export and changed inputs. |
| Benedicite | Compared editions, opened Roman, Byzantine and Anglican use, printed and reopened Greek Daniel 3:58–60. |
| Miserere | Followed Psalms 50 and 51 and checked verse numbering. |
| Psalm 151 and Daniel | Checked availability and switching editions in the reader. |
| 2 Maccabees 7:6 | Inspected the editorial references and returned to Deuteronomy 32:36. |
| John 1 and 6 | Located reviewed witnesses from Douay–Rheims via WEB British. Checked the text-only Prologue offline. |
| Exodus and John | Checked the bread trail, its interpretive alternatives and source attribution. |
| Liturgical Year | Automated calendar and feast comparison tests. Real reader verification of service and cycle remains open. |
| Saved study | Reproduced interleaved saves, removals and export on 360 and 1366 px. Checked restart, failed replacement, recovery and withdrawal using disposable browser profiles. |

Independent content, accessibility and engineering retests used the home page digest above. Accessibility automation found no violations in 28 sampled states. The longer baseline route run reached its external time limit after both widths returned from the 37 coded connections. Keep the whole matrix open until a complete integrated run covers the remaining combinations of keyboard, touch, motion and graphics, including missing alignments, withdrawn links and a real screen reader.

## K07 · Independent reader sheet

Use a disposable profile and the unpacked candidate under `/empyreum/`. Record the manifest commit, device, browser, input method, motion and graphics settings. Keep raw comments private. For each journey record the expected result, what happened, any barrier, its effect on reading and the exact version retested.

1. **Catholic reader.** Find Benedicite, compare Greek Daniel 3:58–60 and Roman Sunday Lauds. Follow the Exodus 16 to John 6 trail. Identify whose interpretation is being presented and where the quotation ends.
2. **Orthodox reader.** Find Ode VIII from the same invocation. Compare Psalm numbering, Psalm 151 and Greek Daniel across editions. Check the attribution of a transmitted reading and whether local practice is distinguished from the named source.
3. **Keyboard and assistive technology.** Start without a pointer. Read Genesis 1:1, select a Hebrew word, return to the occurrence, search for John 1:1 and open Fathers. Check announcements, visible focus, Escape and the return position. Repeat with a screen reader, recording its name and version.
4. **Everyone.** Compare one fixed and one movable feast, switch calendar and return. Save the John text, reopen offline and locate the credit. Record any uncertainty, including where a source or control was hard to find.

Decision pending. Record accept, revise or hold for the exact build after independent feedback. No recording or KJV publication is included.

## Release gates

- K01 still needs named physical measurements against the existing budgets. Preserve failing runs.
- K08 requires an approved rebuild. Compare the staged files with the policy and verify SHA256SUMS. Review NOTES.md, credits.json, licences.json and RESTORE.md.
- K09 requires express approval for a specific build and destination. Keep the text-only version above as the recovery reference subject to current withdrawals.
- K10 after deployment, use a clean profile and the trusted local manifest. Run `python web/tests/release_smoke.py https://www.empyreum.live/ candidate/empyreum/release/manifest.json` from the matching checkout. Recheck offline installation and removal on a real device. Log the served commit, URL and any differences before accepting the release.
