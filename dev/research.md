# Private research and verification

Run the following from `pipeline/` against a private Scripture catalogue. Keep every real packet, extract, report and database outside Git, web assets and public logs. Redirect inputs from files in a private working directory. Examples below use invented material. The pipeline never sends work to another service.

## Register the witnesses

Use `uv run --locked --offline python -m empyreum.research --store ../.local scripture` with one JSON object on standard input, such as `{"address":"engDRA/LUK/1/46"}`. Save the returned witness ID. The command resolves a current, non-empty reading and retains its segment, snapshot and credit.

For a Father, liturgical text or intermediary use the same command ending in `register` with this template.

```json
{
  "kind": "Fathers",
  "edition": "Work, editor or translator, edition, year and stable URL",
  "locator": "Homily and section, page or line",
  "attribution": "Named author, speaker and any uncertainty",
  "context": "The source passage with enough surrounding text to test the reading",
  "trail": "identifier of the underlying witness",
  "intermediary": ""
}
```

For `liturgy`, identify Church, rite, calendar, office, occasion, exact extract and omissions. Use a common trail ID when different indexes lead to the same witness. Record the intermediary even if it credits an earlier author. Respect source terms and keep restricted material out of shared packets. Re-register changed editions, locations or transcriptions.

## Researcher

Run `propose` with one JSON object. Replace each placeholder ID with the registered value. Each call creates a separate investigation, so alternative readings can coexist.

```json
{
  "researcher": "researcher-A",
  "origin": "registered witness ID",
  "target": "another registered witness ID",
  "verb": "refers to",
  "claim": "One directional claim, phrased as the reader would see it.",
  "evidence": "Exact source wording and why it supports this verb.",
  "alternative": "The strongest competing explanation.",
  "uncertainty": "What would settle it?",
  "indexes": []
}
```

Allowed verbs are `quotes`, `refers to`, `is sung at`, `comments on` and `interprets as`. Put registered index witness IDs in the optional list. Save the returned task number.

## Independent verifier

A coordinator runs `packet NUMBER`. Give only that output to a separate reviewer in a fresh context. Withhold the proposal and earlier findings. Read both witnesses at their locators, check the surrounding passage, speaker, work, numbering and intermediary against their editions, and submit the following using `read NUMBER`. The origin is the first source in the packet. A missing source needs a missing flag and may have an empty quote. Otherwise copy short exact excerpts from the registered context.

```json
{
  "verifier": "verifier-B",
  "origin_quote": "Exact excerpt",
  "target_quote": "Exact excerpt",
  "reading": "What can each witness establish independently?",
  "speaker": "Speaker and audience",
  "attribution": "Authorship and chain of transmission",
  "numbering": "Native reference and any difference",
  "indirect": false,
  "missing": false
}
```

The tool records the independent reading once and then reveals the proposal. `compare NUMBER` cannot reveal it before that record exists. Participants supply their own identifiers. The coordinator must enforce separation of reviewers and access to files. A person with direct database access can read everything.

## Critic and human editor

A third reviewer runs `critique NUMBER` after comparing the reports. Challenge the strongest interpretation, the exact words shown to readers and the navigation path. Give a narrower formulation and a retest, or a concrete reason for rejection.

```json
{
  "critic": "critic-C",
  "objection": "One shared noun is weak evidence for a quotation.",
  "wording": "Both texts use the same noun.",
  "result": "revise",
  "reason": "Check for a longer shared phrase and verify the speaker."
}
```

Use `revise`, `reject`, `escalate` or `submit` as the result. Missing passages, indirect attribution and duplicated evidence trails block submission. A new `revise NUMBER` command takes a full changed proposal, preserves the previous record and starts fresh verification. Return unresolved disagreements and the comparison packet to the editor. The research workflow has no publication command. Human decisions remain separate and must refer to the exact revision. The [synthetic regression](../pipeline/tests/test_research.py) demonstrates a disputed cycle.
