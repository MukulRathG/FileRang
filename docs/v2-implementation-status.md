# V2 implementation status

Implemented on `codex/v2-user-files`, isolated under `v2/`. V1 runtime, root Vercel configuration and V1 production workflow are unchanged. Existing untracked handoff, architecture and test evidence were preserved.

Verified locally with synthetic files:

- All 61 original baseline tests and four V1 demo checks pass.
- Three V2 core tests cover full middle/unmatched coverage, decoding errors, ZIP indexing and format/size/path rejection.
- Headless installed Chrome: explicitly selected TXT byte identity; ZIP middle changes; report download; malformed ZIP; reset and reload; request observation with no contents transmitted.
- Additional Chrome worker checks: selected folder comparison; corrupted ZIP; forged advertised size with actual expansion beyond 12 MiB rejected; byte-different CRLF/LF files; 100,000-line rejection; cancellation.
- Separate allowlisted static build succeeds at `artifacts/v2`, with CSP blocking connections and no remote runtime dependencies.

Run `npm run preview:v2` then open http://localhost:4338. `npm run test:v2:browser` needs that server and installed Chrome. A V2-only CI check workflow is provided. V2 documentation describes bounds and supported encodings/ZIP formats.

Publishing is blocked: authenticated Vercel CLI project-list requests repeatedly timed out reaching `api.vercel.com`, including cached CLI 69.5.1 and IPv4 preference. No new project, URL, OIDC policy or deployment was created. Live V1 revalidation was also unavailable through the web tool. Local V1 regression passed; its source/deployment settings were not modified.

Next: restore Vercel connectivity, create a separate `filerang-v2` project, deploy only `artifacts/v2`, verify public signed-out access and V1 live behavior. Then configure a new V2 project/branch/workflow-scoped OIDC policy and deployment job. Do not use the V1 project or policy. No production publication is claimed.
