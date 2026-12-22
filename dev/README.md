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
