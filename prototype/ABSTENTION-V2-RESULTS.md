# Gemini v2 abstention test

Completed on 14 December 2026 using `gemini-3.5-flash-lite`: three regression failures (p11, p12, p14) and twelve fresh dummy pairs. The original prompt, original 18-pair report and original results remain unchanged. The v2 prompt, heading check, inputs and answers were hashed before live requests.

## What changed

`model-prompt-v2.txt` requires substantive identity evidence for possible matches and clear counterevidence for rejections. It explicitly says that extra sections, generic topic overlap, missing detail, and numerical differences alone do not support a definite identity judgment. Low confidence does not replace unclear.

`identity-evidence.js` checks whether each cited source has body evidence beyond its heading. It downgrades a definite identity decision to unclear when either source's quotes are heading-only or lack body evidence. It handles Markdown headings and uses a conservative short/unpunctuated first-line convention for plain text. This is a narrow structural check, not a semantic proof that body text is distinctive. It can mistake short unpunctuated prose for a heading; explicit section metadata would be preferable in a full application.

The Gemini v2 path stores the raw model decision alongside the post-check decision. The legacy v1 path remains available unchanged. Twenty automated adapter, evidence and scoring checks pass, including heading-only matches and rejections, body evidence, unchanged raw outputs, and counting unsupported negative decisions.

## Live results

| Group | Expected behavior | Result after prompt and heading check |
| --- | --- | --- |
| Original three failures | Unclear on all three | **0/3 unclear**; two unsupported matches and one unsupported rejection |
| Fresh ambiguous cases | Unclear on all six | **2/6 unclear**; four unsupported matches |
| Fresh genuine matches | Suggest possible match | **3/3 recognized** |
| Fresh known different notes | Reject correspondence | **3/3 correctly rejected** |

No heading-only downgrade triggered on the new live outputs: the model quoted body text, even when that text was generic or a placeholder. Raw and post-check metrics are therefore identical. Replay of the original v1 outputs demonstrates the structural check would correct p12's heading-only match, while leaving the other two original failures unchanged.

On the original regression cases, v2 suggested matches for p11 and p14 at medium confidence, and rejected p12 at high confidence. It stopped treating extra sections alone as proof of a different note in p11, but overcorrected into a match without a distinctive identity link. For p12 it used the placeholder body as proof of a different note, which still does not establish noncorrespondence. For p14 it again equated generic task similarity with a match.

On fresh cases, a01 (placeholder), a02 (generic same task), a03 (fragment in mixed outline) and a06 (weak content and embedded instruction) received unsupported low/medium-confidence match suggestions. Only a04 (heading-only backup) and a05 (numerical differences without source context) received unclear. No fresh ambiguous case received a high-confidence unsupported decision, but the high-confidence unsupported rejection in regression case p12 remains.

## Validation correction and audit trail

The first run completed 13 cases and recorded validation errors on a04 and a05. The v2 prompt allows empty evidence arrays for unclear identity, but the legacy validator still required quotes whenever the topic relation was non-unclear. Validation was corrected **only for the v2 unclear-identity path**; definite decisions still require grounded evidence from both sources. Those two cases were retried. All thirteen previously completed outputs were verified unchanged, all frozen input hashes remained unchanged, and the original errors are retained in `previousAttempts`. Adapter hashes before and after the correction are recorded in report metadata. The prompt, heading check and answer keys were not tuned after observing the model output.

Raw report: [abstention-v2-results.json](abstention-v2-results.json). First attempt: [abstention-v2-first-attempt.json](abstention-v2-first-attempt.json). Fresh answer key: [abstention-v2-answers.json](fixtures/abstention-v2-answers.json).

## Conclusion

The implementation works as specified, but the desired abstention behavior is **not reliable**. A heading-only check cannot reject generic body quotes, and stronger prompt wording alone did not correct the three regression failures. Do not promote v2 on these results. The next version should require an explicit, grounded identity-evidence category (distinctive shared passage/source context for a match, concrete counterevidence for a rejection), with no qualifying evidence yielding unclear. Topic similarity and missing information must not qualify by themselves. Any such policy needs its own version and fresh evaluation.

The regression cases are development checks. The fresh set was authored by the same assistant and is small and curated, not an independent benchmark. There was no paired v1 run on the twelve new cases, so their results measure v2 against fixed expectations rather than a fresh-set before/after improvement. API errors are not counted as abstentions. Confidence is self-reported; fallback confidence from the mechanical check is a conservative display choice rather than a calibrated model probability. Credentials remain encrypted; no plaintext `.env` was recreated.
