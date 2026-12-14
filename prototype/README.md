# FileRang prototypes

The [Gemini lookup UI](LOOKUP-UI.md) now connects the current evidence-gated v3.1 analyzer through a local backend. It retains the prominent topic label, task explanation, source evidence and explicit human confirmation. Run `node prototype/lookup-server.js` for saved-response examples, or `./prototype/run-lookup.ps1` for explicitly requested live Gemini analysis. Startup makes no API calls. The original three-candidate lookup practice is also available. See the guide for credential handling, limits and validation commands.

## Automatic topic baseline

The prototype keeps the topic label, side-by-side subjects and explanation design. `topic-analysis.js` generates those fields from two strings containing note contents. It receives no filename, folder, candidate ID or expected answer. The clickable trial bundles this same source for local execution.

This is a limited, dependency-free phrase-based baseline, not model inference. It recognizes calibration, decision thresholds, ranking, learning-rate stability and endpoint monitoring. Generic task descriptions and phrase rules are predefined; candidate labels, relationships and evidence quotes are computed. Weak evidence, unsupported phrasing or multiple recognized tasks yield **Topic unclear**. Negation handling is limited and large text is capped at 200,000 characters.

Run the development evaluation from the repository root:

```powershell
node prototype/evaluate.js
```

Inputs and expected relations live in separate fixture files. The evaluator is the only component that reads the expected relations. It checks that evidence quotes occur in the supplied text and writes `evaluation-results.json`. On the initial 12-case development set, 11 relations match, with five abstentions and no false same-topic labels. One genuine paraphrase is missed and returns unclear. Rules and fixtures were authored together, so this is not a held-out accuracy estimate.

The same-topic label does not establish note identity. A sibling-note case from two different projects intentionally receives same-topic status; the user must still inspect content. The timed UI has a separate identity answer for the original dummy scenario, used only after confirmation. Editing a dummy backup invalidates that identity score and shows an unscored result.

The automatic trial reuses previously viewed dummy notes to isolate the change from supplied to generated labels. Its timing is practice. It allows editing a backup excerpt, recalculates the label and evidence from the selected folder or ZIP copy, and preserves edited text with the trial state. No real backups or ZIPs are read or modified. A model-backed generator, fresh independent examples and real discovery remain future validation work.
