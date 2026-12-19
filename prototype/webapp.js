'use strict';
const byId = id => document.getElementById(id);
let connection, inventory = {files: [], roots: {}, warnings: []}, selectedDownload, comparison, confirmed = false;
let revision = 0, busy = false, filePage = 0, changePage = 0, candidateCount = 15, installPrompt;
const pageSize = 60;
const downloadButtons = new Map();
function node(tag, text, className) {const item = document.createElement(tag); item.textContent = text; if (className) item.className = className; return item;}
function status(text) {byId('app-status').textContent = text;}
// Make hidden filename controls visible without changing IDs, paths or note text.
function locationText(value) {
  return String(value).replace(/[\p{Cc}\p{Bidi_Control}\u2028\u2029]/gu,
    character => `[U+${character.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}]`);
}
function locationOf(file) {return file.entryName ? `${locationText(file.path)}\nZIP entry: ${locationText(file.entryName)}` : locationText(file.path);}
function size(bytes) {return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;}
function gate() {
  for (const id of ['pick-downloads','pick-backups','connect-downloads','connect-backups','disconnect','refresh']) byId(id).disabled = !connection || busy;
  byId('real-confirm').disabled = busy || !comparison || !byId('real-recognize').checked || !byId('real-confidence').value;
  byId('real-analyze').disabled = busy || !comparison || !connection?.liveEnabled || comparison.download.text.length > 12000 || comparison.backup.text.length > 12000;
  const canRecycle = !busy && comparison?.deletionReady && confirmed && byId('real-confidence').value === 'Confident';
  byId('recycle-approve').disabled = !canRecycle;
  byId('recycle').disabled = !canRecycle || !byId('recycle-approve').checked;
}
function clearReview() {
  revision++; comparison = null; confirmed = false;
  byId('review').hidden = true; byId('real-recognize').checked = false; byId('real-confidence').value = '';
  byId('recycle-approve').checked = false; byId('confirmation-status').textContent = '';
  gate();
}
async function request(action, payload = {}) {
  const response = await fetch(`/api/${action}`, {method: 'POST', headers: {'Content-Type':'application/json', 'X-FileRang-Token': connection.token}, body: JSON.stringify(payload)});
  const data = await response.json(); if (!response.ok) throw new Error(data.error || 'The operation failed.'); return data;
}
function switchView(cleanup) {
  byId('locations-view').hidden = cleanup; byId('cleanup-view').hidden = !cleanup;
  byId('locations-tab').setAttribute('aria-current', cleanup ? 'false' : 'page');
  byId('cleanup-tab').setAttribute('aria-current', cleanup ? 'page' : 'false');
}
function displayInventory(data) {
  clearReview(); selectedDownload = null; inventory = data; filePage = 0;
  for (const role of ['downloads','backups']) byId(`${role}-root`).textContent = data.roots[role] ? locationText(data.roots[role].path) : 'No folder selected';
  byId('scan-warnings').replaceChildren(...data.warnings.map(text => node('li', text)));
  byId('selected-download').textContent = 'Choose a download to begin.'; byId('download-location').textContent = byId('download-description').textContent = '';
  byId('candidate-list').replaceChildren(); byId('more-candidates').hidden = true;
  renderFiles(); renderDownloads(); gate();
}
function renderFiles() {
  const query = byId('file-filter').value.toLowerCase();
  const filtered = inventory.files.filter(file => {
    const text = `${file.relative} ${file.path} ${file.role}`;
    return `${text} ${locationText(text)}`.toLowerCase().includes(query);
  });
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize)); filePage = Math.min(filePage, pages - 1);
  byId('inventory').replaceChildren();
  for (const file of filtered.slice(filePage * pageSize, (filePage + 1) * pageSize)) {
    const row = document.createElement('tr');
    row.append(node('td', file.role === 'downloads' ? 'Downloads' : 'Backups'), node('td', locationText(file.name) + (file.error ? ' · unavailable' : '')), node('td', locationOf(file), 'path'), node('td', size(file.bytes || 0)));
    byId('inventory').append(row);
  }
  byId('inventory-count').textContent = `${filtered.length} visible files and archive entries · ${inventory.files.length} total`;
  byId('inventory-page').textContent = `${filePage + 1} / ${pages}`;
  byId('inventory-prev').disabled = filePage === 0; byId('inventory-next').disabled = filePage + 1 >= pages;
}
function renderDownloads() {
  const files = inventory.files.filter(f => f.role === 'downloads' && /\.txt$/i.test(f.name) && !f.error);
  downloadButtons.clear();
  byId('download-list').replaceChildren();
  for (const file of files) {
    const button = node('button', `${locationText(file.name)}\n${locationText(file.relative)} · ${size(file.bytes)}`); button.onclick = () => chooseDownload(file); downloadButtons.set(file.id, button); byId('download-list').append(button);
  }
  if (!files.length) byId('download-list').textContent = 'Choose a Downloads folder with .txt notes in Locations. Other file types remain visible there and are kept.';
}
function candidateScore(file) {
  const words = name => new Set(name.toLowerCase().replace(/\.txt$/, '').split(/[^a-z0-9]+/).filter(w => w.length > 2));
  const a = words(selectedDownload.name), b = words(file.relative);
  return (selectedDownload.name.toLowerCase() === file.name.toLowerCase() ? 100 : 0) + [...a].filter(w => b.has(w)).length;
}
function renderCandidates() {
  const files = inventory.files.filter(f => f.role === 'backups' && f.kind !== 'zip' && /\.txt$/i.test(f.name) && !f.error).sort((a, b) => candidateScore(b) - candidateScore(a) || a.relative.localeCompare(b.relative));
  byId('candidate-list').replaceChildren();
  for (const file of files.slice(0, candidateCount)) {
    const button = node('button', `${locationText(file.name)} · ${file.kind === 'zip-entry' ? 'ZIP entry' : 'Folder copy'}\n${locationOf(file)}`);
    button.onclick = () => compareWith(file); byId('candidate-list').append(button);
  }
  if (!files.length) byId('candidate-list').textContent = 'No readable .txt backups found. Choose a backup folder or keep the download.';
  byId('more-candidates').hidden = files.length <= candidateCount;
}
async function chooseDownload(file) {
  if (busy) return;
  clearReview(); selectedDownload = file; candidateCount = 15;
  byId('selected-download').textContent = locationText(file.name); byId('download-location').textContent = locationText(file.path); byId('download-description').textContent = 'Reading local summary…';
  renderCandidates(); const current = revision;
  try {
    const data = await request('workspace/read', {downloadId: file.id});
    if (current === revision) byId('download-description').textContent = `${data.summary.task}\n${data.summary.lines} lines · ${data.summary.characters} characters\nContent preview (first nonempty lines): ${data.summary.excerpt}`;
  } catch (error) {if (current === revision) status(error.message);}
}
function renderChanges() {
  const rows = comparison.changes, pages = Math.max(1, Math.ceil(rows.length / pageSize));
  byId('changes').replaceChildren();
  for (const row of rows.slice(changePage * pageSize, (changePage + 1) * pageSize)) byId('changes').append(node('pre', `${row.side === 'download' ? 'Download' : 'Backup'} · line ${row.line}\n${row.text}`, `from-${row.side}`));
  byId('change-page').textContent = rows.length ? `${changePage + 1} / ${pages} · ${rows.length} changed lines` : 'No text line changes';
  byId('change-prev').disabled = changePage === 0; byId('change-next').disabled = changePage + 1 >= pages;
}
async function compareWith(backup) {
  if (busy || !selectedDownload) return;
  clearReview(); const current = revision; busy = true; gate(); status('Reading both notes and comparing locally…');
  try {
    const data = await request('workspace/compare', {downloadId: selectedDownload.id, backupId: backup.id});
    if (current !== revision) return;
    comparison = data; changePage = 0; byId('review').hidden = false;
    byId('real-topic').textContent = data.identical ? 'Identical content · review the note' : 'Topic not analyzed';
    byId('real-topic-box').dataset.relation = 'unclear';
    byId('real-download-task').textContent = data.download.summary.task; byId('real-backup-task').textContent = data.backup.summary.task;
    byId('real-task-explanation').textContent = 'These local task hints are limited. Read both notes; a shared heading or task does not prove note identity.';
    byId('real-identity').textContent = data.identical ? 'Byte-identical content · human confirmation required' : 'Note identity unresolved';
    byId('real-reason').textContent = data.identical ? 'These two copies contain exactly the same bytes. Verify their subject and locations before selecting the corresponding note.' : 'Different text can mean revisions or independent notes. Review the full sources and changed lines before confirming.';
    for (const role of ['download','backup']) {byId(`review-${role}-path`).textContent = locationOf(data[role]); byId(`review-${role}`).textContent = data[role].text;}
    byId('real-evidence').replaceChildren();
    byId('comparison-summary').textContent = data.identical ? 'Exact duplicate content.' : `${data.changes.filter(r => r.side === 'download').length} download lines and ${data.changes.filter(r => r.side === 'backup').length} backup lines differ.`;
    byId('comparison-detail').textContent = !data.identical && !data.changes.length ? 'Line text matches, but the file bytes differ (for example encoding or line endings). Keep the download until those differences are resolved.' : 'Review every page of changed lines and use the full source panes for surrounding context.';
    byId('deletion-reason').textContent = data.deletionReason;
    byId('real-cloud-notice').textContent = !connection.liveEnabled ? 'Gemini is disabled. Start with npm run start:live to load encrypted settings. Local summaries and comparison still work.' : data.download.text.length > 12000 || data.backup.text.length > 12000 ? 'This pair exceeds the 12,000-character Gemini prototype limit. Nothing is truncated or sent; use the complete local comparison.' : 'This sends the full content of these two notes to Google Gemini and may incur charges. Selection and local comparison do not send content to Gemini.';
    renderChanges(); status('Local comparison ready. Read both sources, then confirm the corresponding note.');
  } catch (error) {status(error.message);} finally {busy = false; gate();}
}
async function analyzeReal() {
  if (byId('real-analyze').disabled) return;
  const current = revision; const pair = comparison;
  confirmed = false; byId('real-recognize').checked = false; byId('real-confidence').value = ''; byId('recycle-approve').checked = false; byId('confirmation-status').textContent = '';
  busy = true; gate(); status('Analyzing the selected notes with Gemini…');
  byId('real-topic').textContent = 'Topic analysis pending'; byId('real-identity').textContent = 'Note identity unresolved'; byId('real-evidence').replaceChildren();
  try {
    const data = await request('analyze', {mode:'live', download:pair.download.text, backup:pair.backup.text});
    if (current !== revision) return;
    byId('real-topic').textContent = {same:'Same topic', related:'Related topic · different task', different:'Different topic', unclear:'Topic unclear'}[data.relation];
    byId('real-topic-box').dataset.relation = data.relation;
    byId('real-task-explanation').textContent = data.relation === 'same' ? 'Both notes appear to cover the same task. This alone does not establish note identity.' : data.relation === 'unclear' ? 'The topic relation is unclear. Inspect the source explanations before deciding.' : 'The tasks appear to differ. Shared headings can hide this distinction; inspect both explanations.';
    byId('real-identity').textContent = {possible_match:'Possible corresponding note · human confirmation required', different_note:'Different note · evidence verified', unclear:'Note identity unclear'}[data.identity];
    byId('real-reason').textContent = data.explanation;
    for (const role of ['download','backup']) {
      byId('real-evidence').append(node('h3', `${role === 'download' ? 'Download' : 'Backup'} evidence`));
      for (const quote of data[`${role}Evidence`]) byId('real-evidence').append(node('blockquote', quote));
    }
    byId('real-evidence').append(node('p', data.identityCheck.accepted ? `Identity evidence verified: ${data.identityCheck.kind.replaceAll('_',' ')}.` : 'No qualifying identity evidence accepted. Unsupported model decisions are withheld.'));
    status('Gemini analysis ready. Review the evidence before confirming.');
  } catch (error) {status(error.message); byId('real-reason').textContent = 'Gemini analysis failed. No model identity decision is available. Inspect the complete local comparison.';}
  finally {busy = false; gate();}
}
async function folderAction(action, payload = {}) {
  if (busy || !connection) return;
  clearReview(); busy = true; gate(); byId('cancel-picker').hidden = action !== 'pick';
  status(action === 'pick' ? 'Choose a folder in the Windows folder picker. If it is not visible, cancel and connect by path.' : 'Reading the connected folders and checking ZIP indexes…');
  try {displayInventory(await request(`workspace/${action}`, payload)); status('Locations updated. Choose Delete Downloads to review notes.');}
  catch (error) {status(error.message);} finally {busy = false; byId('cancel-picker').hidden = true; gate();}
}
byId('locations-tab').onclick = () => switchView(false); byId('cleanup-tab').onclick = byId('start-cleanup').onclick = () => switchView(true);
byId('pick-downloads').onclick = () => folderAction('pick', {role:'downloads'}); byId('pick-backups').onclick = () => folderAction('pick', {role:'backups'});
byId('connect-downloads').onclick = () => folderAction('connect',{role:'downloads',folderPath:byId('downloads-path').value.trim()});
byId('connect-backups').onclick = () => folderAction('connect',{role:'backups',folderPath:byId('backups-path').value.trim()});
byId('cancel-picker').onclick = async () => {try {await request('workspace/cancel-picker'); status('Folder selection cancelled. You can connect a folder by path instead.');} catch {status('Could not cancel the picker. Wait for its timeout, then retry.');}};
byId('refresh').onclick = () => folderAction('refresh'); byId('file-filter').oninput = () => {filePage = 0; renderFiles();};
byId('disconnect').onclick = () => folderAction('disconnect');
byId('inventory-prev').onclick = () => {filePage--; renderFiles();}; byId('inventory-next').onclick = () => {filePage++; renderFiles();};
byId('more-candidates').onclick = () => {candidateCount += 30; renderCandidates();};
byId('change-prev').onclick = () => {if (comparison && changePage > 0) {changePage--; renderChanges();}};
byId('change-next').onclick = () => {if (comparison && (changePage + 1) * pageSize < comparison.changes.length) {changePage++; renderChanges();}};
byId('real-analyze').onclick = analyzeReal;
byId('real-recognize').onchange = byId('real-confidence').onchange = () => {confirmed = false; byId('recycle-approve').checked = false; byId('confirmation-status').textContent = ''; gate();};
byId('real-confirm').onclick = () => {if (byId('real-confirm').disabled) return; confirmed = true; byId('confirmation-status').textContent = 'Corresponding note confirmed. Deletion remains a separate decision.'; gate();};
byId('recycle-approve').onchange = gate;
byId('recycle').onclick = async () => {
  if (byId('recycle').disabled) return;
  const ticket = comparison.ticket; busy = true; gate(); status('Rechecking current files and backup copies before recycling…');
  try {const data = await request('workspace/recycle', {ticket, confirm:true}); displayInventory(data.inventory); status(data.message);}
  catch (error) {clearReview(); status(`${error.message} Refresh files and compare again before a new deletion decision.`);}
  finally {busy = false; gate();}
};
byId('keep-real').onclick = () => {
  if (busy) return;
  clearReview(); status('Download kept. Choose another candidate or another file.');
  (downloadButtons.get(selectedDownload?.id) || byId('cleanup-tab')).focus();
};
window.addEventListener('beforeinstallprompt', event => {event.preventDefault(); installPrompt = event; byId('install').hidden = false;});
byId('install').onclick = async () => {if (installPrompt) {await installPrompt.prompt(); installPrompt = null; byId('install').hidden = true;}};
(async () => {
  try {
    const response = await fetch('/api/setup'); if (!response.ok) throw new Error('Cannot connect to FileRang.'); connection = await response.json();
    displayInventory(await request('workspace/refresh')); status('Choose Downloads and backup folders to begin.');
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/service-worker.js').catch(() => {});
  } catch {status('Cannot reach the local FileRang server. Start it with npm start, then reload.');}
  gate();
})();
