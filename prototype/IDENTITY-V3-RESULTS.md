# Explicit identity evidence: live test and verifier replay

Run on 14 December 2026 with `gemini-3.5-flash-lite`. Nineteen pairs completed: seven selected prior failures and twelve fresh dummy pairs. Versioned prompts, model outputs and reports from earlier experiments were preserved.

## Final result after the v3.1 evidence parser

| Measure | Result |
| --- | --- |
| Prior failures now unclear | **7/7**, versus 0/7 in the selected v2 outputs |
| Fresh ambiguous cases now unclear | **6/6** |
| Unsupported matches or rejections on these 13 ambiguous cases | **0** |
| Fresh genuine matches recognized | **2/3**; one remained unclear |
| Fresh known different notes correctly rejected | **2/3**; one remained unclear |
| Wrong matches on the three fresh known nonmatches | **0/3** |
| Overall identity agreement with the supplied answer key | **17/19** |

There was no v2 live run on the twelve new cases; only the seven regression cases have paired v2/v3 outputs. The fresh comparison is against fixed expected answers, not a fresh-set before/after estimate.

## What the model did versus what the application accepted

The typed schema and revised prompt produced unclear on all seven regression cases without a policy override. On the twelve fresh pairs, the raw model got 8/12 identities right: four of six ambiguous pairs were unclear; b02 was an unsupported medium-confidence match based on a short generic passage, and b06 was an unsupported high-confidence rejection of vague training content. The explicit evidence checker changed both to unclear. It did not upgrade any model abstention.

The other two remaining disagreements are conservative abstentions:

- **b07:** the model declined a genuine paraphrase because one version spelled out the numerical values. It overlooked the alternative shared-source-and-content route even though the source ID CB-64 was present. Improving evidence extraction is preferable to accepting topic similarity alone.
- **b11:** the model declined to reject a probability-reliability note versus a decision-cutoff note. It supplied no explicit different-task evidence. The application respected that abstention rather than manufacturing a decision.

Thus zero unsupported decisions in this set is not perfect recall, calibrated confidence, or proof of production reliability. The raw model still made an unsupported high-confidence decision; the application withheld it.

## Live v3 and the post-run v3.1 correction

The live v3 run froze the prompt, gate, adapter, scorer and test files before requests. It completed eighteen valid responses and recorded an inconsistent-field validation error for b02. Only that failed case was retried with the same frozen code and prompt; all eighteen successful outputs were verified unchanged. The original error remains in `previousAttempts`.

The first verifier was overly conservative on two otherwise valid model decisions:

1. A short, punctuation-free body quotation in b09 was incorrectly treated as a heading. Version 3.1 detects headings in the source note and checks the quotation against the source body, so a short fragment is not automatically removed.
2. In b10 Gemini quoted both distinct source IDs and the explicit independently authored statement but omitted the duplicate anchors array. Version 3.1 extracts identifiers from the grounded identity quotes. An empty duplicate anchor list no longer hides evidence already present in those quotes. Invented supplied anchors are still rejected.

Those corrections are separate files, leaving the live v3 sources and report frozen. `replay-identity-v3-1.js` re-evaluated the **same saved raw responses**, without additional API calls or prompt/answer changes. Live v3 had retained 1/3 genuine matches and 1/3 clear nonmatches; the corrected parsing retains 2/3 of each. This is a post-run development correction, **not a new independent model experiment**. The substantive acceptance criteria were not loosened to generic topic matching.

All **33 automated checks** pass. They cover heading-only and generic evidence, forged categories, invented IDs, duplicate numerical anchors, date-only anchors, mixed-task rejections, source-ID-only matches, distinctive passages, different-task controls, parsed body fragments, separate positive/negative error metrics, provider adapters, and raw/effective output preservation.

## Files and reproduction

- [Policy and limitations](IDENTITY-V3.md)
- [Original live v3 outputs](identity-v3-results.json)
- [First attempt including validation failure](identity-v3-first-attempt.json)
- [Corrected verifier replay](identity-v3-1-results.json)
- [Current evidence-gated Gemini wrapper](gemini-identity-v3-1.js)

```powershell
node --test prototype/test-identity-v3-1.js prototype/test-identity-v3.js prototype/test-abstention-v2.js prototype/test-model-evaluation.js
node prototype/replay-identity-v3-1.js
```

The wrapper `analyzeIdentity(pair, options)` uses the v3 Gemini prompt/schema, retains `rawDecision`, then applies the corrected verifier. V1 and v2 remain explicit historical comparison paths; this experiment does not silently replace their reports or deploy a production UI.

This remains a small curated development set, authored by the same assistant. The regression cases were chosen because they failed earlier. The fresh examples deliberately exercise the stated evidence categories; they are not an independent population sample. Identifier formats, exact numeric anchors, lexical overlap and the five-task rules verifier are bounded heuristics. They can miss real paraphrases or accept coincidental similarities outside this set. Human confirmation remains necessary. Credentials stayed encrypted, plaintext `.env` was not recreated, and no real personal notes were sent.
