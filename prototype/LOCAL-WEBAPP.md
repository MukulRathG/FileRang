# FileRang local webapp

Requires Windows and Node.js 20 or newer. No npm dependencies, accounts or installation downloads are needed. Keep the local server running while using the webapp.

```powershell
npm start
# Or enable the existing DPAPI-encrypted Gemini configuration:
npm run start:live
# Optional alternative port, in PowerShell:
$env:FILERANG_PORT = '4318'
npm start
```

Open the printed `http://127.0.0.1:PORT/` address on this PC. The original saved-response and dummy lookup UI is preserved at `/demo`. In a supporting browser, use **Install FileRang** when offered, or the browser's app-install menu. Installing adds the webapp window; it does not install or start a Windows background service. The service worker is network-only and caches no paths, note contents or API responses. No offline processing is claimed.

## Locations

Choose Downloads and the backup root with the Windows folder picker, or paste the full path from File Explorer into the matching field and click **Grant access & connect**. Each explicit selection grants this server session a scope for file review. Locations shows the selected absolute paths, filenames, subfolders, archive paths and ZIP entry paths, with search and pagination. Any file type appears in the inventory; this version processes only `.txt` notes. No filesystem root is selected automatically. Cancelling preserves the prior selection. The two roots must not overlap.

The native picker can be hidden when the server is launched in a different desktop session, including some agent previews. Use **Cancel folder picker**, then connect by path in that case. Pickers also time out after two minutes. Running `npm start` in your own Windows terminal places Browse in your desktop session; the path option works in either case. The preview's native Browse display has not been verified; path-based access and the review flow can be verified independently.

The local Node backend performs the scan; this is not a hosted website asking for unrestricted Windows Explorer access. The native picker works independently of a browser's directory-picker API. The app does not persist folder selections to disk. **Disconnect folders** revokes this session's selections and outstanding file IDs/cleanup decisions. Restarting the server clears selections and approvals; refreshing files clears comparisons and approvals. Linked directories/files are not followed. `.git`, `.secrets` and `node_modules` subfolders are excluded. Scan warnings remain visible and block recycling.

ZIP reads support ordinary stored and deflated notes, verify CRC32 when reading an entry, reject unsafe entry paths, and never extract files. ZIP64, split archives, encrypted ZIP notes and other compression methods are unsupported. Limits are 10,000 inventory entries, 30 folder levels, 64 MB per ZIP, 12 MB per note and 100,000 lines per compared note. Oversized or unsupported notes are kept; nothing is silently truncated for comparison or Gemini. UTF-8 and BOM-marked UTF-16 are supported; undecodable data is rejected.

## Delete Downloads

1. Choose a downloaded `.txt` note. Its local task hint, first four nonempty lines, line count and character count summarize it. The excerpt is labeled as a content preview, not a generated comprehensive summary.
2. Inspect candidate backups, including folder copies and ZIP entries. Filename overlap orders suggestions; it is not an identity judgment. More candidates remain accessible. Each candidate shows its full location.
3. Select a candidate for local comparison. Read both full notes, the prominent topic/task panel, and all pages of changed lines with source line numbers. The bounded ordered-line algorithm is a text comparison, not a semantic merge or a minimum-edit guarantee. It includes every unmatched line, including additions in the middle of a note.
4. Optionally request Gemini analysis. The button states that the full selected pair is sent to Google Gemini and may incur charges. Local selection, summaries and comparisons make no Gemini requests. The existing v3.1 wrapper and checker supply separate topic and identity judgments. Gemini is limited to 12,000 characters per note; longer notes keep the complete local comparison and cannot be submitted. The key stays in the backend and DPAPI at rest.
5. Read and explicitly recognize the corresponding note, choose confidence, and confirm. Recycle eligibility also requires the user to choose **Confident**. Model suggestions alone never authorize cleanup.
6. For byte-identical copies only, separately tick the Recycle Bin choice and click **Move download to Recycle Bin**. The server consumes a one-use comparison ticket, rescans for newly added backup copies/archives, rehashes the selected pair, checks every discovered same-name backup plus the selected candidate, and refuses if content changed, any copy differs or the scan was incomplete. The native Windows operation verifies the download hash again immediately before moving it to Recycle Bin. There is no permanent-delete fallback in application code.

Files with differences stay in Downloads for further review. Line-ending/encoding differences also block recycling. Recycling requires a fixed local Windows drive; network shares and removable drives are rejected. Merging, writing backups, delayed deletion and app-managed undo remain unimplemented. Restore a recycled file using Windows Recycle Bin. This implementation does not claim an atomic transaction across independently edited files: another program can modify a backup after validation. The prototype checks discovered same-name copies and the manually selected candidate; it cannot prove that renamed or excluded copies are corresponding backups.

Recycling is tested with temporary fixture files and an injected recycle operation; automated tests never recycle the user's files. Native folder selection is intended for the user to perform. No real notes need to be shared to try Locations or local comparisons.

## Package and validation

`npm run package` creates `artifacts/FileRang-webapp-0.2.0.zip`. Extract it, open its `FileRang-webapp` directory, then run `npm start`. The bundle contains the runtime, dummy experiments, docs, tests and placeholder environment example; it excludes encrypted credentials, real selected folders, preview logs, `.git` and dependencies. Live Gemini use requires the existing Windows account's separately stored `.secrets/gemini.env.dpapi`; it is never distributed in the ZIP. The Node launcher decrypts via a captured local process pipe without changing PowerShell execution policy, writing plaintext settings or printing keys.

`npm test` covers local scanning, ZIP paths/integrity, complete middle-of-note changes, stale file rejection, new conflicting backup copies, one-use cleanup tickets, separate human confirmation and the prior evidence-gating regressions. Production reliability has not been established. Frozen experiment inputs and reports remain unchanged.
