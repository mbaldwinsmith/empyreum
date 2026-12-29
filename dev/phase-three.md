# Listening to Scripture · J04, J05 and J10

**29 December 2026 · private review.** The first listening journey pairs a human reading with a complete printed transcript, a Greek word study and a verse bookmark. The recording and transcript stay outside the repository until editorial review. The normal Pages build includes only the four previously cleared packs. No listening content loads with the main application.

## Source record

The [eBible.org MP3 catalogue](https://ebible.org/webaudio/mp3.htm) identifies both the text and recordings as public domain, permits redistribution and explicitly describes offline playback. It credits Michael Paul Johnson and other volunteers as a group. The individual voice is unconfirmed. The collection is the World English Bible. Keep this witness distinct from the British edition in Empyreum.

The [original chapter](https://ebible.org/webaudio/John01.mp3) has SHA-256 `9372cb41e770a8e40a4d0d311090afc144036fa63f681c419b84652370638f81`. Decode the speech between the end of the spoken introduction and the start of verse 15. The reviewed excerpt has SHA-256 `407066fa97e7b3e163ec467c01349e756a6a0983e4c2a707823f719982264f85`. The encoder version affects the bytes. Preserve the reviewed file.

```sh
ffmpeg -v error -i John01.mp3 -ss 15.10 -t 82.42 -map_metadata -1 -ac 1 -ar 24000 -c:a libmp3lame -b:a 48k John-1-1-14.mp3
```

The 227 normalised transcript words match the [24 January 2006 text from the WEB editors](https://www.mail-archive.com/bible@ebible.org/msg03174.html). This corroborates the earlier wording in verses 3 and 14 without identifying the exact script used for the recording. Compare the [current edition](https://ebible.org/eng-web/JHN01.htm). Automated recognition of the final MP3 with Vosk 0.3.45 and vosk-model-small-en-us-0.15 agreed on 225 words. Listen especially at 1:07 and 1:09 in verse 13. The Greek example comes from the existing approved occurrence register and carries its own source and analysis credits. No new translation alignment was inferred.

## Rehearsal

Use a complete staging directory with the word release, the matching private files and Python Playwright with Chromium. Set site and input to absolute paths. The review generator checks the audio hash, transcript IDs, evidence links and original token. Keep the output on loopback. The release allowlist rejects an additional listening pack until separately integrated.

```sh
preview=$(mktemp -d)
(cd pipeline && .venv/bin/python -m empyreum.listening "$site" "$preview/empyreum" "$input/Empyreum-Listening.json" "$input/John-1-1-14.mp3")
python web/tests/listening.py "$preview/empyreum"
python -m http.server 4392 --bind 127.0.0.1 --directory "$preview"
```

Open /empyreum/offline/ and choose the first journey. The audio and transcript are one verified copy. The bookmark stores the verse ID locally, scoped to the site, edition and transcript. It survives a presentation update and removal of the downloaded pack. Clear it by selecting the bookmarked verse again. Audio never starts automatically. When audio fails, all 14 verses and the word study remain readable.

The Chromium test closes the persistent browser, makes the server unavailable and launches again offline at 320, 393 and 1366 pixels. It checks bookmark return, Greek grammar, keyboard playback, pause, decoder failure, reconnection, a simulated revision, replacement and removal. The original four-pack tests passed at 320 and 1200 pixels. The private rehearsal does not establish human approval or a live deployment.

## Remaining checks

A human editor must compare the recording with the transcript and confirm reuse and offline rights. Retain text-only access until that decision is recorded. Repeat the journey on the approved integration build before closing J10. See the [K01 measurement record](phase-three-performance.md) for device conditions and limits.
