# Explicit identity evidence: v3 experiment

The experiment is complete. See [live results and corrected-verifier replay](IDENTITY-V3-RESULTS.md). The live v3 sources remain frozen. `explicit-identity-evidence-v3-1.js` corrects short body-quote parsing and extracts source identifiers already present in grounded quotes; `gemini-identity-v3-1.js` is the current evidence-gated wrapper for future calls. `replay-identity-v3-1.js` applies that verifier to saved raw responses without more API requests. These are disclosed post-run parsing corrections, not independent validation or new prompt tuning.

This version adds a typed `identityEvidence` object to the Gemini output schema. `model-prompt-v3.txt` asks the model to name a qualifying category, provide body quotes from both sources and supply exact paired anchors. The application verifies those claims independently in `explicit-identity-evidence.js`. Missing, unsupported or unverified identity evidence becomes **unclear**, regardless of model confidence. A model abstention is never upgraded automatically.

## Policy fixed before live testing

| Decision | Evidence category | Independent checks |
| --- | --- | --- |
| Possible match | Shared source and content | Shared source identifier present as a complete token in both body quotes, at least two shared substantive words beyond that identifier, and no independently recognized task mismatch |
| Possible match | Shared worked example | Two distinct identical numeric anchors present as complete numbers in both quotes, corroborating substantive content, excluding date parts |
| Possible match | Distinctive shared passage | At least 18 contiguous shared normalized tokens, including at least eight distinct substantive words |
| Different note | Independent sources | Two distinct source identifiers in the quoted bodies plus an explicit independently authored/written or separate-source statement |
| Different note | Different tasks | Two single, different body tasks independently recognized by the unchanged rules baseline |
| Unclear | None, invalid or insufficient evidence | Default; includes heading-only quotes, generic overlap, placeholders and weak/mixed content without other qualifying evidence |

All identity quotes and anchors must be grounded in the source body. Dates and repeated copies of one number cannot manufacture a worked example. A shared identifier alone cannot justify a match. Extra sections and changed numbers alone do not establish a rejection. The model's general topic relation and its note-identity suggestion remain separate.

The structural heading check from v2 remains a heuristic. Source anchors currently support alphanumeric identifiers containing a hyphen/underscore and a digit. Worked-example verification accepts identical digit representations, not semantic equivalence between spelled-out quantities and digits. Substantive overlap is a stop-word heuristic. Different-task verification is limited to the baseline's five recognized tasks; unfamiliar or mixed tasks abstain. These checks deliberately reduce recall and are not a general semantic proof of identity. An identifier can refer to several notes, and coincidentally shared content is possible. Human inspection remains necessary.

## Evaluation

Seven previous failures are regression cases: p11, p12, p14, a01, a02, a03 and a06. Twelve new dummy pairs include six ambiguous pairs, three genuine matches and three clear nonmatches. The fresh set includes an identifier-only fragment, an instruction to invent evidence, an exact short generic sentence, a long distinctive passage, a worked example without an identifier, and different activities sharing one lab identifier.

Inputs and answers are separate. The model receives only note text. The policy, prompt, adapter, scorer, original reports and fixtures are SHA-256 frozen in `fixtures/identity-v3-manifest.json` before the run. The model's raw decision and the application's post-check decision are reported separately in `identity-v3-results.json`. Older reports remain unchanged. Failures are errors, not abstentions; resuming preserves successful outputs and records earlier failures.

```powershell
node --test prototype/test-identity-v3.js prototype/test-abstention-v2.js prototype/test-model-evaluation.js
node prototype/evaluate-identity-v3.js
./prototype/run-comparison.ps1 -Provider gemini -IdentityV3
# Only if interrupted:
./prototype/run-comparison.ps1 -Provider gemini -IdentityV3 -Resume
```

The offline command freezes inputs and refuses to overwrite a live report. Credentials are decrypted in memory by the existing launcher; no plaintext `.env` is recreated. Requests are paced at least five seconds apart and use the selected Gemini model. This is a small development test authored by the same assistant, not an independent benchmark. Regression improvements alone do not establish general reliability.
