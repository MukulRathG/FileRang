'use strict';
const $ = id => document.getElementById(id);
let setup, selected, result = null, revision = 0, pending = false, finished = false, started = Date.now();
const labels = {same: 'Same topic', related: 'Related topic · different task', different: 'Different topic', unclear: 'Topic unclear'};
function gate() {
  $('confirm').disabled = !result || pending || finished || !$('recognize').checked || !$('confidence').value;
  $('recognize').disabled = $('confidence').disabled = !result || pending || finished;
  $('saved').disabled = !setup || pending;
  $('live').disabled = !setup?.liveEnabled || pending;
}
function invalidate() {
  revision++; result = null; finished = false;
  $('recognize').checked = false; $('confidence').value = ''; $('outcome').textContent = '';
  $('topic-label').textContent = 'Topic not analyzed'; $('topic-box').dataset.relation = 'unclear';
  $('download-subject').textContent = $('backup-subject').textContent = 'Read the content below.';
  $('task-explanation').textContent = 'A shared heading or task does not establish that two notes are versions of the same document.';
  $('identity-label').textContent = 'Note identity unresolved';
  $('confirm').textContent = 'Confirm this note for comparison';
  $('identity-reason').textContent = 'Load a saved response or request analysis before confirming.';
  $('provenance').textContent = ''; $('evidence-panel').hidden = true; $('status').textContent = '';
  gate();
}
function choose(sample) {
  selected = sample; started = Date.now(); invalidate();
  $('download').value = sample.download; $('backup').value = sample.backup;
  $('sample-name').textContent = sample.file || `Dummy comparison ${sample.id}`;
  $('location').hidden = !sample.file; $('copy').value = 'folder';
  if (sample.file) { $('module').textContent = sample.module; locationLabel(); }
  for (const button of $('samples').children) button.setAttribute('aria-current', String(button.dataset.id === sample.id));
}
function locationLabel() {
  const entry = `Google_ML_Cert/${selected.folder}/${selected.file}`;
  $('path').textContent = $('copy').value === 'zip' ? `D:\\Backups\\Google_ML_Cert.zip · Entry: ${entry}` : `D:\\Backups\\${entry.replaceAll('/', '\\')}`;
}
function populate() {
  const practice = $('comparison-set').value === 'practice';
  $('sample-help').textContent = practice ? 'Working with models notes.txt · Three candidates for the same download. Live analysis is required for these contents.' : 'Choosing an example replaces both notes. Saved responses make no API calls.';
  $('samples').replaceChildren();
  const list = practice ? setup.practice : setup.samples;
  for (const sample of list) {
    const button = document.createElement('button'); button.dataset.id = sample.id;
    button.textContent = sample.file || `${sample.id} · ${sample.backup.split('\n')[0]}`;
    button.onclick = () => choose(sample); $('samples').append(button);
  }
  choose(list.find(s => s.id === 'b09') || list[0]);
}
function quotes(id, items) {
  $(id).replaceChildren();
  for (const text of items || []) { const q = document.createElement('blockquote'); q.textContent = text; $(id).append(q); }
  if (!items?.length) $(id).textContent = 'No supporting quote supplied.';
}
function show(data) {
  result = data;
  $('topic-label').textContent = labels[data.relation]; $('topic-box').dataset.relation = data.relation;
  $('download-subject').textContent = data.downloadSubject; $('backup-subject').textContent = data.backupSubject;
  $('task-explanation').textContent = data.relation === 'same'
    ? 'Both notes appear to cover the same task. Independent notes can cover the same task; review the separate identity evidence below.'
    : data.relation === 'unclear' ? 'The available content does not establish the topic relation. Read more context before deciding.'
    : 'The task explanations appear to differ. A shared heading or vocabulary can hide this distinction; inspect both sources before confirming.';
  $('identity-label').textContent = {possible_match: 'Possible corresponding note · human confirmation required', different_note: 'Different note · evidence verified', unclear: 'Note identity unclear'}[data.identity];
  $('identity-reason').textContent = data.explanation;
  $('provenance').textContent = `${data.mode === 'saved' ? 'Saved Gemini response · checked again offline · no API call' : 'Live Gemini response'} · evidence policy ${data.policyVersion}.`;
  quotes('download-evidence', data.downloadEvidence); quotes('backup-evidence', data.backupEvidence);
  $('identity-evidence').textContent = data.identityCheck.accepted
    ? `Verified identity evidence: ${data.identityCheck.kind.replaceAll('_', ' ')}. Download: “${data.identityEvidence.downloadQuote}” Backup: “${data.identityEvidence.backupQuote}”`
    : `No qualifying identity evidence accepted. ${data.identityCheck.triggered ? 'An unsupported model decision was withheld. ' : ''}Read more source context or check another note.`;
  $('evidence-panel').hidden = false;
  $('confirm').textContent = data.identity === 'possible_match' ? 'Confirm this note for comparison' : 'Confirm despite identity warning';
}
async function analyze(mode) {
  if (pending || !setup || (mode === 'live' && !setup.liveEnabled)) return;
  invalidate(); const current = revision;
  const pair = {download: $('download').value, backup: $('backup').value};
  pending = true; gate(); $('status').textContent = mode === 'live' ? 'Analyzing with Gemini… You can keep reading both notes.' : 'Checking saved evidence…';
  try {
    const response = await fetch('/api/analyze', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-FileRang-Token': setup.token}, body: JSON.stringify({...pair, mode})});
    const data = await response.json();
    if (current !== revision) return;
    if (!response.ok) throw new Error(data.error);
    show(data); $('status').textContent = 'Analysis ready. Review the sources before confirming.';
  } catch (error) {
    if (current === revision) $('status').textContent = error instanceof TypeError ? 'Cannot reach the local prototype. Restart it and reload this page.' : error.message;
  } finally {
    pending = false;
    if (current !== revision) $('status').textContent = 'Notes changed while analysis was running. Analyze the current contents before confirming.';
    gate();
  }
}
$('download').oninput = $('backup').oninput = invalidate;
$('comparison-set').onchange = () => { if (setup) populate(); };
$('copy').onchange = () => { invalidate(); $('backup').value = $('copy').value === 'zip' ? selected.zip || selected.backup : selected.backup; locationLabel(); };
$('saved').onclick = () => analyze('saved'); $('live').onclick = () => analyze('live');
$('recognize').onchange = $('confidence').onchange = gate;
$('confirm').onclick = () => {
  if ($('confirm').disabled) return;
  finished = true;
  $('outcome').textContent = `You selected this pair for comparison (${ $('confidence').value.toLowerCase() }). ${result.identity !== 'possible_match' ? 'The analyzer’s identity warning remains unresolved. ' : ''}No files were changed.`;
  gate();
};
$('keep').onclick = () => { invalidate(); finished = true; $('outcome').textContent = 'No match confirmed. Download kept; no files were changed.'; gate(); };
$('other').onclick = () => { invalidate(); $('outcome').textContent = $('comparison-set').value === 'practice' ? 'Choose another candidate for this download on the left.' : 'Choose another sample on the left. Each saved example has its own download.'; $('samples').querySelector('button')?.focus(); };
setInterval(() => { $('elapsed').textContent = `${Math.floor((Date.now() - started) / 1000)}s · practice only`; }, 1000);
(async () => {
  try {
    const response = await fetch('/api/setup'); if (!response.ok) throw new Error(); setup = await response.json();
    populate();
    if (!setup.liveEnabled) $('live-notice').textContent += ' Live analysis is currently disabled; launch with run-lookup.ps1 to enable it.';
  } catch { $('status').textContent = 'Cannot load the local prototype. Restart it and reload this page.'; }
  gate();
})();
