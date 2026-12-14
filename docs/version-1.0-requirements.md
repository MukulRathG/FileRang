# FileRang version 1.0 requirements

Recorded on 30 November 2026 during the Understand phase. This document captures the user's experience and agreed requirements for the first usable version. These requirements describe planned behavior.

## Problem and intended outcome

Cleaning Downloads takes roughly half an hour per day across several days during a cleanup period, often prompted by storage warnings. The largest time cost is locating backups and deciding whether a downloaded file can safely be deleted.

The user compares downloaded notes with trusted backups on D drive. Finding the corresponding backup requires browsing folders, inspecting contents, and sometimes researching which certification module covers a topic. FileRang should reduce that effort and help preserve useful changes while reclaiming storage.

## Evidence from the user's workflow

- Unclear filenames make documents difficult to find. To locate certificates, the user filtered for PDFs, tried certificate and vendor name variations, and eventually recognized the certification title printed inside each document.
- D drive holds trusted topic backups in ZIP archives and extracted folders. A topic such as `Google_ML_Cert` contains module folders such as `Mod_1_20Nov2026`, `Mod_2_21Nov2026`, and `Mod_3_24Nov2026`.
- The date in a module folder name records its latest update. The user renames the existing folder when incorporating changes and then ZIPs the topic folder.
- A filename such as `Working with models notes` may omit the module. The user has searched online to identify the relevant module, located its backup, and renamed the download to include that module for future reference.
- Modified dates alone provide limited confidence because studying and editing can change them. When backup copies disagree, choosing the trusted content may require personal experience or research.
- Comparing a downloaded text file of roughly 10 MB with its backup missed 12 lines in the middle. After deleting the download, the user spent about an hour recovering useful ML library notes through the project and commit history.
- The user now uses WinMerge for comparison. Locating the older file remains the main bottleneck.
- Relevance also affects deletion decisions. The user consults tasks, OneNote, calendars, and vendor information. In one case, a vendor's certification update date helped establish that older slides needed replacing.

## Agreed first-version scope

### Files and backup discovery

- Start with `.txt` notes in Downloads.
- Search for corresponding notes in both topic ZIP archives and extracted backup folders on D drive.
- Use filenames and backup contents to suggest where a downloaded note belongs within the topic and module structure.
- Provide a short folder index describing contents and their place in that structure, with version and update history information to help locate related notes.
- Suggest clearer filenames using short topic or module acronyms.
- When several matches are plausible, ask the user to confirm where the downloaded note belongs. Suggest naming and organization improvements to reduce future ambiguity.

### Comparison and review

- Compare the downloaded note with the selected backup and show the changes.
- Record a brief description of changes in a log file and show it when the user starts a Downloads cleanup or backup process.
- When backup candidates disagree, show their differences and let the user choose the trusted content.
- Help merge useful changes into the backup note.
- When versions disagree on the same passage, ask the user which version to keep and which to discard.
- Let the user review the merged note before approving the backup update.

### Backup updates and recovery

- After approval, update the existing backup to support the storage-saving goal.
- If the same note exists in both a ZIP archive and an extracted backup folder, update both copies.
- Keep previous backup copies available for undo for a maximum of 30 days.

### Download cleanup

- Require a separate deletion decision after the user reviews the merged backup.
- Offer two choices for the downloaded file, delete immediately or delete after 30 days.
- Immediate deletion moves the file to the Windows Recycle Bin.

## Expected user flow

1. Start a cleanup or backup session and review the brief change log.
2. Review likely backup matches for a downloaded `.txt` note, using folder context and suggested naming.
3. Confirm the correct match when FileRang finds ambiguity.
4. Review differences and resolve conflicting passages.
5. Review and approve the merged note.
6. Update the existing backup, including both ZIP and extracted copies when present, and retain recovery copies for up to 30 days.
7. Separately choose immediate deletion through the Recycle Bin or deletion after 30 days for the downloaded copy.

## Details to resolve during design

- The format and location of the folder index, change log, and update history.
- How approved naming and folder organization suggestions are applied.
- How the user selects backup locations and confirms which ZIP and extracted copies correspond.
- How matching suggestions and text differences are presented for large notes.
- How updates to both backup copies recover from partial failures.
- The destination for deletion after 30 days and how a scheduled deletion can be reviewed or cancelled.
- How undo retention expires and how that storage use is shown to the user.

## Success criteria

- The user can locate a corresponding backup using the note's subject even when its filename lacks a module name.
- The user can inspect content differences, including changes in the middle of a large text file, before approving an update or deletion.
- Ambiguous matches and conflicting passages receive an explicit user decision.
- Approved content reaches both corresponding backup copies and can be recovered within the configured retention period of up to 30 days.
- Cleanup offers the agreed deletion choices after review.
- The user spends less time locating backups and deciding what can leave Downloads. A numerical time-saving target remains to be established.
