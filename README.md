# FileRang
FileRang organizes your Downloads folder with a preview of every move and a one-step undo that restores files to their original locations.

The current local webapp provides folder locations, .txt Downloads review, ZIP backup discovery, full text comparison and separately approved Recycle Bin cleanup for verified identical copies. Merging, backup updates, delayed deletion and app-managed undo are planned.

With Node.js 20+ installed, run `npm start` in this folder and open the printed local address. Choose Downloads and backup folders in **Locations**, then open **Delete Downloads**. `npm run start:live` enables optional Gemini analysis using the existing encrypted Windows settings; startup makes no API calls. Stop the server with Ctrl+C.

Run `npm test` for automated checks or `npm run package` to create the credential-free ZIP in `artifacts/`. See the [local webapp guide](prototype/LOCAL-WEBAPP.md) for installation, permissions, limits and cleanup behavior.
