# FileRang Demo v1.0 user guide

## Hosted demo

The hosted version lets you try FileRang using fictional sample files. No personal folders are accessed. Cleanup is simulated, Gemini is disabled, and no API key is required. Demo changes last only until reload. Demo v1.0 is the sample release; the full local Windows application is a separate edition. Site access is controlled by the hosting settings; the shareable release is intended for anyone with the URL.

### Try the review flow

1. Open the demo. Locations lists sample Downloads, backup copies and a simulated ZIP entry. Filter by a filename or path to inspect the inventory.
2. Click **Delete Downloads** or **Start Delete Downloads review**.
3. Select **calibration.txt** from Downloaded notes, then its **calibration.txt** backup. Read the task hints, source panes and comparison summary. The files are identical.
4. Tick **I read both notes…**, select **Confident**, and click **Confirm this note**.
5. Tick the separate simulated cleanup checkbox and click **Simulate moving download to Recycle Bin**. The sample disappears from this page. No Windows file is touched.
6. Click **Reset sample files** in the header to restore the original examples.

### Try changed and unrelated notes

- Compare **threshold-review.txt** with its backup. The downloaded version changes the threshold and adds a holdout check. Review the changed lines. Cleanup remains disabled because the contents differ.
- Compare **weekend.txt** with a calibration backup. Inspect their different subjects and source text. Click **Keep download**.
- Choose **Unsure** to see how confirmation and cleanup controls respond. A confirmation alone never enables cleanup for differing content.

### Folder controls

Both sample folders start connected. **Disconnect folders** clears the view. Browse or connect loads the corresponding sample folder; typed paths do not grant access to real folders. **Refresh files** refreshes the current sample view. Reset restores removed examples and both folders.

Hidden control characters in filename and path labels appear as bracketed codes such as `[U+202E]`. These markers help you read the actual location without hidden text-direction changes. Original note text and file identifiers are preserved. You can search for a displayed code in the location filter.

### What to check in the UI

- Whether the folder inventory and backup locations are understandable.
- Whether choosing a download and backup feels clear.
- Whether source text and changed lines are readable at your window size.
- Whether recognition, confidence, confirmation and separate cleanup approval are easy to follow.
- Whether warnings explain why differing notes must be kept.

## Real local Windows application

Requires Windows and Node.js 20 or later. In the FileRang project directory run `npm start`, then open the printed localhost URL. Keep that process running while using the application.

In Locations, browse to Downloads and a separate backup folder, or paste full paths and explicitly connect them. Review .txt notes using the same selection, comparison and confirmation flow. Other file types are listed but are not processed. ZIP support has limits described in `prototype/LOCAL-WEBAPP.md`.

Actual recycling is available only for verified byte-identical copies after the required confirmation and separate approval. Restore real recycled files through Windows Recycle Bin. Merging, backup updates, delayed deletion and application-managed undo are not implemented.

Optional Gemini analysis requires the separately configured local credentials and `npm run start:live`. Explicitly requesting analysis sends the selected two notes to Google Gemini and may incur charges. Folder selection and local comparison do not request Gemini analysis.

## Troubleshooting

- Hosted sample missing after cleanup: click Reset sample files or reload.
- No sample downloads: connect the sample Downloads folder and select Delete Downloads.
- Cleanup disabled: choose an identical pair, recognize it, select Confident, confirm, then tick separate approval.
- Gemini button disabled: expected in the hosted demo.
- Local app cannot connect: start `npm start` and use its printed URL.

## Rebuild the hosted demo

From FileRang run `node prototype/build-hosted-demo.js`. This writes a static site to `../sites/filerang-demo/dist`. Only generated UI assets, fictional samples and this guide are copied. The existing local server and Windows file operations are unchanged.
