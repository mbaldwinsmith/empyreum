# K01 · Repeatable reader performance checks

**Status on 29 December 2026.** The automated checks use a desktop browser and touch emulation. A timed run on a named modest Android phone remains outstanding. The earlier Pixel 8 reader report is useful qualitative feedback. It supplies no timing or memory measurements.

## What is measured

Each profile runs the full site three times. The release workflow already captures the log, and exits with a failure when a median falls outside the positive limits in [budgets.json](../web/tests/budgets.json). There is no automatic retry or threshold increase. Keep the original log if retesting.

- First text covers navigation, opening the first selected book and finding a visible non-empty paragraph. The clock includes browser automation. A visibility check cannot establish when a person first perceived the text.
- Bytes include completed Chromium network transfers through first text. Cache and service workers are bypassed for the test page only. The local server uses uncompressed HTTP.
- Search covers opening the controls, entering Benedicite, choosing the first match and displaying the Daniel 3:57–90 reading.
- Frame stability uses the 57th sorted interval out of 60 keyboard rotations in the opening map. Each key must be handled and the label layout must change. The log also gives the slowest interval per run. These animation callback intervals do not measure GPU presentation directly.
- Peak JS heap uses a 50 ms sampler plus a final sample. It can miss short peaks and excludes browser, worker and graphics memory. Android Chrome may report rounded values. Never describe it as total device or process memory.

## Reproduce the desktop checks

Serve a verified release from its parent directory. Use a quiet host, keep other builds stopped and set CHROMIUM to the Chrome executable. The workflow uses Python Playwright 1.56.0 for its two automated profiles.

```sh
python -m http.server 4392 --bind 127.0.0.1 --directory "$candidate"
```

From the repository in another shell, run the following command. During local development only, add `--staged` for a site awaiting a release manifest. It records the root HTML digest.

```sh
python web/tests/performance.py http://127.0.0.1:4392/empyreum/
```

## Physical Android check

Use a dedicated test handset with no private tabs, a trusted computer, Android platform tools and Python Playwright 1.62.0. Authorise USB debugging locally. Keep the phone unlocked in portrait with Chrome in the foreground, browser desktop mode off, power saving off and no other activity. Start at a stable temperature. Record the phone model, RAM, OS, screen refresh setting, battery and thermal state in the conditions string. Omit device identifiers and personal information.

Use the same loopback server with a packaged release. Choose unused ports and an unused test origin. The commands assume a single authorised handset. Run only if both port mappings succeed. Remove only mappings created for this test.

```sh
adb reverse --no-rebind tcp:4392 tcp:4392
adb forward --no-rebind tcp:9222 localabstract:chrome_devtools_remote
python web/tests/performance.py http://127.0.0.1:4392/empyreum/ --android "$conditions" > phone.log
adb forward --remove tcp:9222
adb reverse --remove tcp:4392
```

Clean up both mappings even if the check fails. Turn off USB debugging afterwards. The runner opens and closes its own tabs, checks Android and touch capability, retains the native viewport and graphics settings and verifies the release revision served to the phone. It does not clear the device's storage. USB and automation costs are included. The host-side request and the phone must read the same manifest revision. Record any heat or connection changes. A user agent check cannot establish physical hardware on its own.

The Android limits reuse the provisional mobile limits for comparison. Retain all three runs and their medians with the hardware details. Review any overrun before agreeing a physical baseline. No phone was connected during development. A negative control rejected desktop Chromium in Android mode, and a deliberately excessive timing median triggered a regression result.

## Local evidence

Linux x86-64, Intel Xeon Platinum 8573C, Chromium 133.0.6943.0, Playwright 1.62.0, software rendering, pixel ratio 1. The desktop viewport was 1366 × 840 at normal CPU speed. Touch emulation used 393 × 840 at 4× CPU slowdown. The runner used a fresh browser context for each measurement. The Phase 3 rehearsal and control release 8736107 share the same reader HTML and assets. The opening journey does not load the offline library.

Medians across three runs in each profile. The first control failed the simulation gate. Its repeat passed but included a 20,382 ms first text outlier. The large spread on identical software warrants a stable-host comparison before attributing changes to the reader. Thresholds stayed fixed.

| Site | Profile | First text (ms) | Transfer (B) | Search (ms) | Frame p95 (ms) | Peak JS (MiB) | Median gate |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| Control | desktop | 1443 | 4013389 | 441 | 33.4 | 30.9 | Pass |
| Control | mobile-simulation | 8653 | 4013389 | 2205 | 316.6 | 39.6 | Investigate |
| Repeat | desktop | 951 | 4013389 | 431 | 83.3 | 31.5 | Pass |
| Repeat | mobile-simulation | 4408 | 4013389 | 1008 | 166.6 | 35.8 | Pass |
| Phase 3 | desktop | 2499 | 4013389 | 921 | 266.7 | 31.9 | Investigate |
| Phase 3 | mobile-simulation | 4134 | 4013389 | 991 | 150 | 35.1 | Pass |

Phase 3 staging index SHA-256 was `24edb1114efce2d6ff850ee1a687091a632d99ad26538f81525d0a10d03f8ced`. Preserve the hosted CI results for the final packaged build separately.


<details>
<summary>Individual runs, in order</summary>

All samples transferred 4,013,389 B through first text. Times are in milliseconds, with JS heap in MiB.

| Set | Profile | First text | Search | Frame p95 | Slowest frame | JS heap |
| --- | --- | --- | --- | --- | --- | --- |
| Control | desktop | 1744, 1443, 1209 | 536, 382, 441 | 100, 33.4, 33.4 | 100, 116.7, 83.4 | 30.9, 33.1, 30.5 |
| Control | mobile-simulation | 6009, 8653, 10014 | 1745, 2205, 3094 | 316.6, 133.3, 499.9 | 416.6, 233.4, 749.9 | 38.0, 39.6, 39.6 |
| Repeat | desktop | 2219, 682, 951 | 553, 285, 431 | 83.4, 50, 83.3 | 100, 116.6, 116.7 | 31.5, 40.6, 30.9 |
| Repeat | mobile-simulation | 4408, 3170, 20382 | 792, 1008, 2701 | 166.6, 116.7, 283.3 | 233.4, 200, 316.6 | 30.8, 39.6, 35.8 |
| Phase 3 | desktop | 2165, 2499, 2968 | 921, 757, 1623 | 166.8, 266.7, 266.7 | 283.3, 366.6, 466.7 | 31.9, 38.1, 30.6 |
| Phase 3 | mobile-simulation | 12269, 4134, 2972 | 3775, 791, 991 | 150, 150.1, 149.9 | 266.7, 883.3, 183.4 | 35.1, 40.5, 31.9 |

</details>

### Isolated repeat

The same Phase 3 index passed all original limits when run without the other browser suites. These are three fresh runs per profile. Each entry lists the runs followed by the median. Transfer is in bytes, sampled JS heap in MiB and other values in milliseconds. Retain the earlier failures as evidence of variability. The repeat does not establish that host load was the only cause or that physical phone performance meets the limits.

| Profile | First text | Transfer | Search | Frame p95 | Sampled JS heap |
| --- | --- | --- | --- | --- | --- |
| desktop | 1672, 1481, 920 → **1481** | 4013389, 4013389, 4013389 → **4013389** | 438, 464, 416 → **438** | 99.9, 50.1, 83.3 → **83.3** | 30.8, 30.6, 39.0 → **30.8** |
| mobile-simulation | 3101, 5894, 4071 → **4071** | 4013389, 4013389, 4013389 → **4013389** | 1130, 3192, 1303 → **1303** | 283.3, 183.4, 116.8 → **183.4** | 31.4, 30.9, 39.3 → **31.4** |
