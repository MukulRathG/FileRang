# Rules versus model comparison

## Explicit identity evidence (v3 / corrected verifier v3.1)

Gemini can now return typed identity evidence, independently checked before a match or rejection is allowed. Missing or unverified evidence defaults to unclear. [Results and limitations](IDENTITY-V3-RESULTS.md) cover the seven regression failures and twelve new pairs, raw model decisions versus accepted decisions, conservative misses, and a post-run parser correction replayed without additional API calls. The current wrapper is `gemini-identity-v3-1.js`; historical v1/v2 comparison paths and reports remain unchanged.

## Versioned abstention experiment

The Gemini v2 experiment adds an explicit abstention prompt and a heading-only identity-evidence check without changing the frozen v1 prompt or original results. [Results and limitations](ABSTENTION-V2-RESULTS.md) document all 15 completed cases, including failures. It did not reliably produce unclear judgments, so it remains an explicit experimental path rather than replacing the legacy comparison silently.

```powershell
# Offline freeze/check (refuses to replace an existing live report)
node prototype/evaluate-abstention-v2.js
# Actual model run; uses encrypted Gemini credentials
./prototype/run-comparison.ps1 -Provider gemini -AbstentionV2
# Resume errors only, preserving successful results
./prototype/run-comparison.ps1 -Provider gemini -AbstentionV2 -Resume
node --test prototype/test-model-evaluation.js prototype/test-abstention-v2.js
```

## Gemini option

Gemini is another hosted provider for the unchanged frozen comparison. The adapter uses Google's `generateContent` REST endpoint, the frozen prompt as system instructions, the same JSON schema and verbatim evidence checks. The key is passed in `x-goog-api-key`, never a URL or saved report. OpenAI credentials are not reused or forwarded. Blocked, truncated, malformed or ungrounded responses remain errors. Reports are written separately to `comparison-gemini.json`.

Configure `GEMINI_API_KEY` and `GEMINI_MODEL` locally in a new Git-ignored `.env` (see `.env.example`), then encrypt and run:

```powershell
./prototype/protect-env.ps1 -Profile gemini
./prototype/run-comparison.ps1 -Provider gemini -CheckOnly
./prototype/run-comparison.ps1 -Provider gemini -Diagnose
./prototype/run-comparison.ps1 -Provider gemini
```

Each provider's credentials live in its own `.secrets/PROVIDER.env.dpapi`. The encryption command refuses overwrites. A newly discovered `.env` with OpenAI variable names was preserved as `.secrets/pending.env.dpapi`, with plaintext removed; that pending copy is not loaded automatically. The original OpenAI encrypted configuration remains unchanged. Gemini credentials are now configured and encrypted. A live comparison with `gemini-3.5-flash-lite` completed all 18 pairs; see [results and limitations](GEMINI-RESULTS.md).

If a run stops, `./prototype/run-comparison.ps1 -Provider gemini -Resume` preserves completed rows and retries only errors and unattempted pairs. It verifies the provider, model and frozen hashes before resuming. Earlier failures remain recorded in `previousAttempts` rather than being erased from the audit trail.

References: [Gemini API keys](https://ai.google.dev/gemini-api/docs/api-key), [generateContent API](https://ai.google.dev/api/generate-content), [structured output](https://ai.google.dev/gemini-api/docs/structured-output).

## Local model option

The same frozen 18 pairs, prompt, schema, evidence checks and scoring can run against either Ollama's native chat API or an OpenAI-compatible local server such as LM Studio. These adapters do not read the encrypted OpenAI credentials and do not send an Authorization header. Endpoints must be loopback URLs; redirects and explicitly cloud-tagged models are rejected. The local server must actually load a local model; the client cannot audit a server's internals or guarantee it never forwards requests.

Start your chosen server and load an installed model, then use its exact model identifier:

```powershell
# Ollama, default endpoint http://127.0.0.1:11434
./prototype/run-local-comparison.ps1 -Provider ollama -Model YOUR_INSTALLED_MODEL

# LM Studio, default endpoint http://127.0.0.1:1234/v1
./prototype/run-local-comparison.ps1 -Provider local-openai -Model YOUR_LOADED_MODEL
```

`-BaseUrl` overrides the default for other loopback ports. Requests are sequential, with no retries; the default local timeout is 120 seconds per pair, adjustable with `LOCAL_LLM_TIMEOUT_MS` (1,000–300,000). Each generation is capped at 3,000 tokens. Ollama receives the schema in `format`; OpenAI-compatible servers receive it in `response_format`. Some model/server combinations may not support structured output: those failures remain errors, not successful judgments. Reports are saved separately as `comparison-ollama.json` or `comparison-local-openai.json`, preserving the OpenAI report.

Adapter tests use mocks and do not establish local-model accuracy. On 14 December 2026, no server was reachable at ports 11434, 1234 or 8080, so no local-model comparison had yet run. References: [Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs), [LM Studio structured outputs](https://lmstudio.ai/docs/developer/openai-compat/structured-output).

The UI design remains unchanged. This offline evaluation tests the automatic judgment before connecting a model to that UI. It sends only dummy note text, with no filesystem tools, candidate metadata, expected answers or rules outputs.

The frozen rules baseline is evaluated on 18 fresh pairs: implicit numerical paraphrases, closely related tasks, negated task descriptions, mixed and incomplete text, independent notes about the same task, and an instruction embedded inside a note. Expected topic relations and note-identity suggestions are stored separately in `fixtures/fresh-answers.json`. These fixtures were authored by the same assistant, so this is a fresh development comparison, not independent validation.

The baseline remains unchanged. The first baseline run freezes SHA-256 hashes of its source, inputs, answers and model prompt in `fixtures/fresh-manifest.json`. Subsequent runs refuse changes to those files. Do not tune on this dataset and reuse its name.

## Metrics fixed before the live model run

- Topic agreement and identity agreement are separate.
- A model **confident wrong match** is `identity=possible_match` and `confidence=high` on a known `different_note` pair. Report the count over completed known negative pairs, and also the wrong count over high-confidence suggestions with known identity answers.
- High-confidence suggestions on answer-key `unclear` pairs are reported separately as unsupported suggestions.
- Self-reported confidence is not a calibrated probability.
- The rules baseline has no confidence output. Its `same` topic label is mapped to a possible-match suggestion to represent the UI's “possible version” behavior; all its wrong suggestions are counted, while confidence-specific metrics remain unavailable. This mapping does not claim that a correct same-task judgment is itself incorrect.
- API errors, refusals, invalid evidence and incomplete responses are errors, never abstentions. Report completed/attempted coverage alongside denominators. Partial runs cannot be used to claim a model is safer.

## Running

Use Node.js 22 or later; no packages are needed.

```powershell
node prototype/compare-analyzers.js
node --test prototype/test-model-evaluation.js
```

For a live OpenAI comparison, configure `OPENAI_API_KEY` and `OPENAI_MODEL` in the local process environment, then run:

```powershell
node prototype/compare-analyzers.js --live
```

Never put a key in this repository or paste it into chat. Select the API model explicitly through `OPENAI_MODEL`; the runner has no implicit model choice. The runner uses the Responses API with strict structured output, `store:false`, and a 3,000-output-token cap per pair. The prompt, schema, evidence validation and errors are handled in `model-analyzer.js`. A live run attempts up to 18 sequential calls, no automatic retries, at most 60 seconds per call, stopping early on connection or account errors. API usage is billed separately from ChatGPT. Documentation: [OpenAI quickstart](https://developers.openai.com/api/docs/quickstart), [structured output guide](https://developers.openai.com/api/docs/guides/structured-outputs).

On this Windows workspace, local credentials are encrypted with DPAPI CurrentUser in `.secrets/openai.env.dpapi`. Both `.env` patterns and `.secrets/` are Git-ignored. `prototype/protect-env.ps1` encrypts a new plaintext `.env`, verifies a decrypt round-trip and only then removes the plaintext. It refuses to overwrite an existing encrypted file. Do not commit the encrypted file either. DPAPI binds protection to the Windows account; software running as that account can decrypt it. It is not protection from a compromised account or a claim that deleted plaintext was securely erased.

Use the launcher to load credentials into process memory, run the comparison and restore the previous environment without writing a decrypted file:

```powershell
./prototype/run-comparison.ps1 -CheckOnly
./prototype/run-comparison.ps1
```

Raw validated decisions, evidence, returned model ID, usage, latency and response IDs are saved in `comparison-live.json` after each call. Keys and HTTP error bodies are never written. `comparison-baseline.json` explicitly says the model has not run; adapter tests use mocked responses and are not model-performance evidence.

## Initial baseline result

On the frozen 18 pairs: 10/18 topic relations and 9/18 identity suggestions match the answer key. There are two possible-match suggestions among eight known different-note pairs, both independent same-task notes. Eleven pairs return unclear. These are small, curated, correlated examples: 2/8 is a sample count, not a production false-positive estimate.

Credentials are configured and protected locally. A diagnostic request on 14 December 2026 returned HTTP 429 with `error.code=credit_balance_exhausted` and `error.type=insufficient_quota`. No comparison has completed. The organization associated with the key needs API credits before retrying; this is not request throttling. See [OpenAI's error-code guide](https://developers.openai.com/api/docs/guides/error-codes) and [API billing](https://platform.openai.com/settings/organization/billing).

`./prototype/run-comparison.ps1 -Diagnose` makes one request and writes only model name, readiness and allowlisted diagnostic codes to `api-diagnostic.json`. It never saves the raw server error message. The seven adapter and scoring tests pass with mocked responses; they do not demonstrate model performance. Once billing is ready, run the diagnostic and then the full comparison. Compare full coverage, missed genuine matches, confident wrong suggestions, unclear outputs, evidence quality, latency and usage before changing the prototype's analyzer.
