# FileRang 1.0 — Discover & Map

Phase 2 started on 14 December 2026. This working map draws on the [Understand phase requirements](version-1.0-requirements.md) and the user's walkthrough of a backup lookup. The proposed workflow describes planned behavior.

## Current cleanup journey

| Step | What the user does today | Cost or uncertainty |
| --- | --- | --- |
| Find the module | Reads a note such as `Working with models notes` and sometimes looks up the certification syllabus. | The subject is recognizable, but the filename can omit the module. |
| Locate a backup | Browses D-drive topic folders, dated module folders and ZIP archives. | Locating the older note takes more effort than opening the comparison. The module date records a folder update and gives limited evidence about a particular passage. |
| Decide what to preserve | Compares notes in WinMerge and uses subject knowledge or research when copies disagree. | A previous comparison missed 12 lines in the middle of a roughly 10 MB file. Recovering them after deletion took about an hour. |
| Refresh the backup | Incorporates useful edits, renames the existing module folder to reflect the update date and ZIPs the topic folder. | A topic can have both extracted and archived copies. Their correspondence and content need checking. |
| Decide what can leave Downloads | Considers backup coverage and whether the material is still relevant, sometimes consulting tasks, OneNote, calendars or vendor information. | Cleanup takes roughly half an hour per day during cleanup periods. The share spent on lookup and review is unknown. |

## Proposed version 1.0 journey

| Stage | What FileRang presents or does | User decision or outcome |
| --- | --- | --- |
| Start | Show the brief change log when a cleanup or backup session begins. Start with downloaded `.txt` notes. | The user can see what changed in earlier work before handling the next note. |
| Locate | Search filenames and contents in D-drive ZIPs and extracted folders. Show likely notes with their topic, module, version and update history. For each module, the folder index shows its name, main topics and a few headings from its notes. Suggest a clearer name using a short acronym and organization improvements where helpful. | The user uses the module description to recognize where the download belongs and confirms ambiguous matches. If the search ends without a confirmed match, the note stays in Downloads and its cleanup ends there. |
| Establish trusted content | Show differing passages from the ZIP and extracted copies together for review. | For each passage, the user can keep either version or merge useful details from both into the draft. |
| Compare and merge | Show changes between the download and the selected backup, including edits deep inside a large file. Help assemble the useful passages into a merged note. | The user resolves conflicting passages and prepares a draft for review. |
| Review before approval | Show the downloaded note and merged draft side by side. Highlight the passage being checked in both panes, with a few lines above and below it. | The user checks that the full passage appears in the intended location before approving the backup update. |
| Update and recover | After approval, update each corresponding backup. Show the extracted file path and, for an archived note, the ZIP path and entry within it. Check each saved copy against the approved merged note and show the result beside its path. If the extracted copy succeeds and the ZIP update fails, keep the updated extracted copy and retry the ZIP using the approved merged note. Retain previous copies for undo for up to 30 days and log a brief description of the changes. | Keep the download until both copies are confirmed to match the approved merged note. |
| Clean up | Once every corresponding backup is confirmed to match the approved note and any approved moves and renames are confirmed complete, present a separate deletion decision. Either move the download to the Windows Recycle Bin immediately or schedule that move for 30 days later. Show files waiting for deletion and allow cancellation before their scheduled deletion. | The user chooses when to delete the download and can review or cancel a pending deletion. |
| Revisit an edited download | If a downloaded note changes during its 30-day wait, cancel its scheduled deletion and let the user compare the edited note with the backup again. | The user reviews and approves the new changes, confirms the backup updates, then makes a fresh deletion decision. |
| Undo a backup update | Cancel any pending deletion of the associated download and keep it. Restore the ZIP and extracted copies to what each contained before the update. Verify each restoration and show its result beside the copy’s path. Offer comparison of the download with the restored backups. | The user sees confirmation that both copies were restored, reviews the comparison and makes a fresh deletion decision. |

## First discovery walkthrough

For `Working with models notes`, the user first read the downloaded note to identify its subject. They searched the certification syllabus online for “Working with models” to identify the module that covered it. They then opened that module’s backup on D drive and checked its content against the download to confirm the match.

The backup contained the same “Working with models” heading. The user compared a few lines beneath it with the download and recognized the same explanation. This confirmed which note to compare. The full comparison for edits comes later.

If the first heading matched but its explanation differed, the user would check the next heading and read a few lines beneath it in both notes. If that section matched, they would open the pair in WinMerge to see what changed. If it also differed, they would check other notes in the same module.

If none of the notes in the module matched, the user would return to the certification syllabus to see whether another module covered the topic. If they found one, they would check that module’s backup. If the search still yielded no match, they would keep the downloaded note.

Each backup candidate should show its filename, topic, module, path and matching heading, with a few lines beneath that heading, so the user can choose which note to inspect. A preview to test should also let the user inspect the next section or another note in the module.

The user's backups sit under one main backup folder on D drive, containing separate topic folders and their ZIP archives. The exact root path has yet to be supplied. A setup flow to test would let the user choose that main folder, then discover the topic folders and archives beneath it.

To pair a ZIP entry with an extracted note, the user first checks that the filename matches and that both notes sit under the same topic and module. They then compare the heading and a few lines in both copies to confirm they are versions of the same note.

When a passage differs between confirmed copies, the user would read both versions and judge the explanations against their knowledge of the topic. If unsure, they would consult the vendor’s documentation. If each version contains useful details, they would combine those details in the merged passage.

For the roughly 10 MB note, use the 12 lines missed in the middle as a final-review scenario. With the download and merged draft side by side, can the user account for all 12 highlighted lines and use the surrounding text to verify their placement before approving?

For large notes, provide a list of changed sections and Next change and Previous change controls. These should jump between highlighted passages so the user can review changes throughout the note.

If the extracted copy updates successfully but the ZIP update fails, the user wants to keep the updated extracted copy and retry the ZIP with the merged note they approved. The download stays in place until FileRang confirms that both backup copies match that approved note.

For delayed cleanup, the user wants the download moved to the Windows Recycle Bin after 30 days. Provide a dedicated Pending deletions view inside FileRang, accessible when starting a cleanup session, where the user can review waiting files and cancel any pending deletion before it happens.

Each Pending deletions entry should show the filename, full path, scheduled deletion date and backup verification status, with an action to cancel that file’s deletion.

If the user edits a downloaded note during that waiting period, FileRang should cancel its scheduled deletion. Show “Deletion cancelled — file changed” with an action to compare it with the backups again. The user wants to review and approve the new changes before deciding whether to delete the download. The earlier deletion choice expires when the note changes.

For undo, the user wants both the ZIP and extracted copies restored to their respective contents before the update, with confirmation that both restorations succeeded. If the copies differed before the update, undo should recover each copy’s own previous contents.

Undo also cancels any pending deletion of the associated download. The user wants to keep the download and compare it with the restored backups before making another deletion decision.

The user wants each module’s short folder-index description to include the module name, the main topics it covers and a few headings from its notes. These details should help them recognize where a downloaded note belongs.

The folder index should be browsable inside FileRang and also available as a readable file in the main backup folder, so the user can consult it directly when needed.

The brief change log should also be available inside FileRang and as a readable file in the main backup folder, so the user can check it directly when needed.

For a note’s update history, the user wants the update date, a short summary of what changed and the headings affected by the change. Keep detailed differences available to open for 30 days after the update. After that, retain the update dates, short summaries and affected headings so the user can still understand what changed.

Each note’s update history should be viewable inside FileRang and available as a readable file beside the note in both the extracted backup folder and the ZIP archive. The user wants to check its history directly whichever backup copy they open.

For a suggested rename, show the current filename and the suggested name together. The user wants to edit the suggestion before approving the rename. Apply the approved filename to all three corresponding notes, the download, the extracted backup and the entry inside the ZIP. The user wants the shared name to make the copies easier to find and recognize next time.

If renaming succeeds for some copies and fails for another, keep the successful renames and retry the failed rename. Keep the download until FileRang confirms that all three corresponding notes use the approved name, then present the separate deletion decision once the other backup checks are also complete.

If another file already uses the approved name at a destination, pause the rename and let the user choose a different shared name for all three copies. Show the new name for review and require approval before applying it. The revised shared name is subject to the same per-copy confirmation before the deletion decision.

Undoing a rename should restore the download, extracted backup and note inside the ZIP to their respective previous filenames. Show confirmation for each copy so the user can check that the rename was fully undone.

For folder organization suggestions, show the current path and proposed path for each move. The user wants to approve each move before FileRang changes the folder organization. An approved move to another module applies to the note in both the extracted folder and the ZIP archive, keeping both under the same module. Show confirmation that each move succeeded.

If the extracted copy moves successfully but the ZIP move fails, keep the successful move and retry the ZIP move. Keep the download until FileRang confirms both backup copies are under the approved module as well as matching the approved content. Then present the separate deletion decision.

Undoing a module move should return both backup copies to their respective previous locations. Show confirmation for each copy so the user can check that the module move was fully undone.

When retries keep failing, show which copy failed, its path and the reason for failure. Offer retry or stopping and returning later. Preserve successful changes and the downloaded note until everything is confirmed. Preserve enough progress to let the user resume the unfinished work later.

For undo recovery copies, show storage use and expiry dates. Remind the user three days before recovery copies expire so they have time to review the update and decide whether to undo it. Show the reminder inside FileRang and as a Windows notification so the user can see it even when they are not using the app.

For this example, the user estimates that finding the correct backup took 10–15 minutes, including checking the certification syllabus and reading notes to confirm the match. This is a recalled estimate for one lookup. It covers the work before opening WinMerge.

The user's target is to find and confidently confirm the correct backup in about 1–2 minutes, including checking headings and a few lines of content. Use the same example to assess a future prototype, timing from the start of backup lookup through confirmation of the correct note. Record comparison and deletion-decision time separately. This target is agreed for the lookup scenario and awaits prototype validation.

## Validation to carry into design

| Area | Prototype validation |
| --- | --- |
| Backup lookup | Test selecting the single main backup folder and discovering its topic folders and ZIP archives. Use the candidate details and module index to find and confirm the example note against the 1–2 minute target. |
| Large-note review | Test the changed-section list and Next change and Previous change controls with changes distributed through the roughly 10 MB note. Verify all 12 lines in the middle against the download, with surrounding context, before approval. |
| Partial operations and recovery | Test per-copy results, failure reasons, retry and resuming later for updates, moves, renames and undo. Confirm successful work is preserved and the download remains until the required checks complete. |
| Delayed cleanup | Test reviewing and cancelling pending deletions, automatic cancellation after an edit or backup undo, and returning to comparison before a fresh deletion decision. |

The remaining design questions discussed in this walkthrough have recorded user decisions. The map covers lookup, match confirmation, comparison, approval, backup updates, retry, cleanup, undo, naming, history and expiry reminders. These decisions await prototype validation. Implementation details such as readable file formats and background scheduling remain for technical design.
