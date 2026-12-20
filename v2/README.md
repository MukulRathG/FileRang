# FileRang V2

Browser-only read-only review of explicitly selected TXT notes and TXT/folder/ZIP backups. No backend, analytics, persistence, Gemini, merge, deletion, or backup writes. File objects exist only in session memory. Reset/reload releases selections. Report exports contain both source texts; share them intentionally.

Run `npm ci`, `npm run preview:v2`, then open http://localhost:4338. Run `npm run test:v2` and `npm run test:v2:browser` (Chrome required). `npm run build:v2` emits only the static allowlist into `artifacts/v2`. V1 source, build and production workflow remain separate.

ZIP indexing reads the central directory without decompression. Stored and deflated TXT entries are supported; encrypted, ZIP64, split archives, invalid paths, duplicate note paths and unsupported encodings/formats are rejected. Only the selected entry is expanded in a worker using locally bundled fflate 0.8.4 (MIT). Output is counted during streaming, then length and CRC32 checked. Cancellation terminates the worker. ZIP compressed data is limited to 64 MiB per session; only one comparison runs at a time. Direct note bytes are loaded only on comparison. Every unmatched line is retained, with 200-row UI pages and full report export; matching is bounded ordered matching, not a guaranteed minimal edit script. Line review normalizes CRLF; original-byte identity does not.

Deployment target must be a NEW project named `filerang-v2`, never `filerang-demo`. Deploy only `artifacts/v2` with its own `.vercel` project link. The static config blocks network connections with CSP `connect-src 'none'`. Do not reuse the V1 OIDC policy. Automatic deployment requires a new project-scoped OIDC policy constrained to this branch and a dedicated V2 deployment workflow; it is not configured yet.
