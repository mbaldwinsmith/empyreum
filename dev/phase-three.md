# John 1:1–14 · Text and Greek word study

The owner withdrew the recording on 29 December 2026. The earlier recording approval is superseded. The [passage](../sources/alpha/listening.json) retains the wording of the [24 January 2006 World English Bible](https://www.mail-archive.com/bible@ebible.org/msg03174.html). Verses 3 and 14 differ from the [current edition](https://ebible.org/eng-web/JHN01.htm). The [publisher](https://ebible.org/eng-web/copyright.htm) places the text in the public domain. The approved Greek study carries separate credits.

The release verifies the text and rendered page, rejects the withdrawn MP3 and checks for embedded audio. The offline worker removes the withdrawn pack revision on activation. It leaves the other saved readings and bookmark storage alone. Reopen the library online and save *In the beginning* again to keep the text offline.

With the packaged directory in site and CHROMIUM set, run the following checks.

```sh
python web/tests/listening.py "$site"
python web/tests/offline_library.py --site "$(dirname "$site")"
```

Keep J04, J05 and J10 open until a replacement recording is separately cleared, approved and verified. See the [K01 measurement record](phase-three-performance.md) for the remaining physical phone check.
