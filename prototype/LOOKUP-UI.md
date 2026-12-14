# Gemini lookup UI

The main `/` page is now the [local webapp](LOCAL-WEBAPP.md) with Locations and Delete Downloads. The saved Gemini trial described below remains at `/demo`. Use `npm start` for local review or `npm run start:live` for optional Gemini analysis.

Run from `D:\SOLO_Project\FileRang` with Node.js 20 or newer. No dependencies or install step are needed.

```powershell
# Saved Gemini responses only; no credentials or API requests needed:
node prototype/lookup-server.js

# Live mode: decrypt the existing Gemini settings in memory for the server:
./prototype/run-lookup.ps1
# Optional port and credential check:
./prototype/run-lookup.ps1 -Port 4318
./prototype/run-lookup.ps1 -CheckOnly
```

Open the printed address (default `http://127.0.0.1:4317`) in a browser on the same Windows computer. Keep the command running; stop with Ctrl+C. Do not open the HTML directly. The launcher restores its process environment when the server exits and never recreates a plaintext configuration file. Server startup and page loading make no Gemini requests.

The default comparison set contains 19 saved dummy examples from the frozen live v3 report. Select an example and click **Load saved Gemini response** to recheck its raw output through the corrected v3.1 verifier offline. Both notes must exactly match the saved example. This is a disclosed replay of an existing generation, not new inference or independent validation. No answer keys are sent to the browser or analyzer.

Choose **Original lookup practice** to inspect the same three module-3 candidates as the prior inline trial, with the original download and sample folder/ZIP variants. Both sections appear in full. Those contents have no saved v3 generation; they require an explicit live request. Sample locations are illustrative. No real backup discovery or archive access is implemented. Original inline trials remain untouched.

In live mode, **Send both notes to Gemini & analyze** sends the complete text in both boxes to the configured Google Gemini model and may incur charges. The local server calls `gemini-identity-v3-1.js`; neither the API key nor raw provider errors are returned to the browser. There are no automatic retries, analysis on selection, or background requests to Gemini. Live requests are serialized with a five-second minimum spacing. Edited text exists in memory only; switching examples/copies or reloading discards it. No notes, decisions, or feedback are persisted.

The prominent topic label uses Gemini's topic relation. The side-by-side task descriptions use the existing, limited local phrase analyzer and are labeled as hints; uncertainty is preserved. The separate identity card uses only the evidence-gated decision. Same topic does not imply same note. An unsupported match or rejection is displayed as **Note identity unclear**, with notice that the decision was withheld. Supporting quotes are displayed as literal text; identity quotes are shown as verified only when accepted by the checker. Model self-reported confidence is not presented as a reliability score.

Human confirmation requires a completed analysis of the current contents, explicit recognition, and the user's confidence choice. An unresolved/different-note decision has an explicit warning on the confirmation button and recognition text. Analysis never confirms a note automatically. Editing, switching candidates/copies, starting a new analysis, errors, and choosing no match clear the prior confirmation. Responses arriving after a change are discarded. Confirmation only records a selection in this page; comparison, merges, disk updates, undo, and deletion are not implemented.

The server listens on IPv4 loopback only, allowlists its three UI assets, checks the Host and Origin, and requires a per-process request token for analysis. It limits text to 12,000 characters per note. API responses and assets are not cached; external scripts and framing are blocked. This is a local development prototype, not production authentication or production validation.

Validation:

```powershell
node --test prototype/test-lookup-server.js prototype/test-lookup-ui.js prototype/test-identity-v3-1.js prototype/test-identity-v3.js prototype/test-abstention-v2.js prototype/test-model-evaluation.js
```

Tests cover every saved pair, the real v3.1 wrapper with mocked Gemini HTTP, unsupported-decision downgrades, failures, edited text, stale responses, confirmation gates, original candidates/ZIP variants, and local request boundaries. They do not make paid calls. The frozen reports, prompts, analyzer and verifier remain unchanged.
