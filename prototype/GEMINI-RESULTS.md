# Gemini versus rules: completed dummy-note comparison

Run on 14 December 2026 using the user's selected `gemini-3.5-flash-lite` model. All 18 frozen pairs completed with validated JSON and verbatim evidence quotes. The first connection check succeeded. A quota response interrupted case p17; the runner preserved the first 16 outputs and resumed only p17 and p18. The original 429 remains in p17's `previousAttempts`, while the completed result has no unresolved errors. The first 16 outputs were verified unchanged after resume.

| Measure | Rules baseline | Gemini |
| --- | --- | --- |
| Completed pairs | 18/18 | 18/18 |
| Topic relation agrees with answer key | 10/18 | 12/18 |
| Note-identity suggestion agrees with answer key | 9/18 | 15/18 |
| Genuine-match pairs suggested for inspection | 0/6 | 6/6 |
| Wrong possible-match suggestions on known different-note pairs | 2/8 | 0/8 |
| High-confidence wrong possible-match suggestions on known different-note pairs | Unavailable: no confidence output | 0/8 |
| Correctly abstained on ambiguous pairs | 3/4 | 1/4 |
| Identity abstentions across all pairs | 11 | 1 |

The rules' same-topic label is interpreted as a possible-version suggestion for this comparison; this does not claim a same-task classification is semantically wrong. Gemini marked all six genuine match suggestions high confidence. None of these six high-confidence suggestions was a known wrong match. Confidence is model-reported and uncalibrated.

## What still failed

- **p11, mixed tasks and missing provenance:** the answer key requires unclear. Gemini confidently rejected the pair as different notes. A downloaded fragment might instead be part of a longer note containing both tasks.
- **p12, insufficient backup content:** Gemini suggested a possible match with low confidence, citing a shared heading despite insufficient substantive content.
- **p14, same topic without identifying details:** Gemini suggested a possible match with low confidence rather than abstaining.

Zero high-confidence wrong *match suggestions* therefore does not mean zero confidently wrong *decisions*. There was one high-confidence disagreement on an ambiguous pair, plus two unsupported low-confidence match suggestions. Several topic-relation disagreements also show that the model sometimes conflates different projects with different tasks.

## Interpretation and next step

Gemini recognized all six genuine paraphrases that the rules abstained on and avoided both independent-project false match suggestions. It was less cautious than the baseline on incomplete or ambiguous notes. Keep the human confirmation design and evaluate stronger abstention behavior before using this analyzer for real cleanup decisions. Any revised prompt should get a new version and fresh examples, rather than tuning on this frozen set and reporting the same cases as independent evidence.

This is a small, curated set authored by the same assistant, with related examples and supplied expected answers. It is not a population error-rate estimate or a real-file lookup-speed test. Successful generations used 8,739 reported total tokens, with median API latency of about one second per pair; that excludes the connection check, quota error and waiting time.

Raw data: [completed comparison](comparison-gemini.json), [first attempt](comparison-gemini-first-attempt.json), [connection check](api-diagnostic-gemini.json). Credentials remain DPAPI-encrypted in Git-ignored `.secrets/gemini.env.dpapi`; plaintext `.env` was removed. No real notes or backups were sent.
