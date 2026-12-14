'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {analyzeIdentity} = require('./gemini-identity-v3-1');
const {applyExplicitIdentityCheck} = require('./explicit-identity-evidence-v3-1');
const {describe} = require('./topic-analysis');
const {createWorkspace} = require('./local-files');
const fresh = require('./fixtures/identity-v3-pairs.json');
const regression = require('./fixtures/fresh-pairs.json');
const abstention = require('./fixtures/abstention-v2-pairs.json');
const report = require('./identity-v3-results.json');
const pairs = [...fresh, ...regression, ...abstention];
const samples = report.rows.map(row => {
  const pair = pairs.find(p => p.id === row.id);
  if (!pair || !row.rawDecision) throw new Error('Saved sample is unavailable');
  return {id: row.id, download: pair.download, backup: pair.backup};
});
const publicResult = (result, pair, mode) => ({
  mode, policyVersion: '3.1', relation: result.relation, identity: result.identity,
  explanation: result.explanation, identityCheck: result.identityCheck,
  downloadEvidence: result.downloadEvidence, backupEvidence: result.backupEvidence,
  identityEvidence: result.identityCheck.accepted ? result.identityEvidence : null,
  // Task descriptions are bounded local hints, separate from Gemini's topic relation.
  downloadSubject: describe(pair.download).subject, backupSubject: describe(pair.backup).subject
});
function createLookupServer(options = {}) {
  const workspace = createWorkspace(options.workspaceOptions);
  const token = crypto.randomBytes(32).toString('hex');
  const liveEnabled = options.liveEnabled ?? Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL);
  let busy = false, lastLive = 0;
  return http.createServer(async (req, res) => {
    const host = `127.0.0.1:${req.socket.localPort}`;
    const send = (status, body, type = 'application/json') => {
      res.writeHead(status, {'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      res.end(type === 'application/json' ? JSON.stringify(body) : body);
    };
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== `http://${host}`)) {
      send(403, {error: 'Open the prototype at its printed loopback address.'}); return;
    }
    if (req.method === 'GET' && req.url === '/api/setup') {
      send(200, {token, liveEnabled, samples, practice: require('./lookup-practice.json')}); return;
    }
    const assets = {'/': ['webapp.html', 'text/html'], '/demo': ['lookup-ui.html', 'text/html'], '/lookup-ui.js': ['lookup-ui.js', 'text/javascript'], '/lookup-ui.css': ['lookup-ui.css', 'text/css'], '/webapp.js': ['webapp.js', 'text/javascript'], '/webapp.css': ['webapp.css', 'text/css'], '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'], '/icon.svg': ['icon.svg', 'image/svg+xml'], '/service-worker.js': ['service-worker.js', 'text/javascript']};
    if (req.method === 'GET' && Object.hasOwn(assets, req.url)) {
      const [file, type] = assets[req.url];
      send(200, fs.readFileSync(path.join(__dirname, file), 'utf8'), type); return;
    }
    if (req.method !== 'POST' || !['/api/analyze','/api/workspace/pick','/api/workspace/connect','/api/workspace/cancel-picker','/api/workspace/disconnect','/api/workspace/refresh','/api/workspace/compare','/api/workspace/read','/api/workspace/recycle'].includes(req.url)) { send(404, {error: 'Not found'}); return; }
    if (req.headers['x-filerang-token'] !== token || req.headers['content-type'] !== 'application/json') {
      send(403, {error: 'Reload the prototype before analyzing.'}); return;
    }
    let input;
    try {
      const chunks = []; let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 100000) { send(413, {error: 'This prototype accepts at most 12,000 characters per note.'}); return; }
        chunks.push(chunk);
      }
      input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch { send(400, {error: 'Invalid comparison request.'}); return; }
    if (req.url.startsWith('/api/workspace/')) {
      try {
        let data;
        if (req.url.endsWith('/pick')) data = await workspace.pick(input?.role);
        else if (req.url.endsWith('/connect')) data = await workspace.pick(input?.role, input?.folderPath ?? '');
        else if (req.url.endsWith('/cancel-picker')) data = workspace.cancelPicker();
        else if (req.url.endsWith('/disconnect')) data = workspace.disconnect();
        else if (req.url.endsWith('/refresh')) data = await workspace.refresh();
        else if (req.url.endsWith('/compare')) data = await workspace.compare(input?.downloadId, input?.backupId);
        else if (req.url.endsWith('/read')) data = await workspace.inspect(input?.downloadId);
        else data = await workspace.recycle(input || {});
        send(200, data);
      } catch (error) {send(400, {error: error.message});}
      return;
    }
    const pair = {download: input?.download, backup: input?.backup};
    if (!['saved', 'live'].includes(input?.mode) || Object.values(pair).some(s => typeof s !== 'string' || !s.trim() || s.length > 12000)) {
      send(400, {error: 'Provide two notes of 1–12,000 characters and choose an analysis mode.'}); return;
    }
    if (input.mode === 'saved') {
      const sample = samples.find(s => s.download === pair.download && s.backup === pair.backup);
      if (!sample) { send(422, {error: 'No saved Gemini response for these exact contents. Restore a sample or explicitly request live analysis.'}); return; }
      const raw = report.rows.find(r => r.id === sample.id).rawDecision;
      send(200, publicResult(applyExplicitIdentityCheck(raw, pair), pair, 'saved')); return;
    }
    if (!liveEnabled) { send(503, {error: 'Live analysis is unavailable. Start with run-lookup.ps1 to load encrypted Gemini settings.'}); return; }
    if (busy || Date.now() - lastLive < 5000) { send(429, {error: 'An analysis is running or cooling down. Wait a few seconds and retry.'}); return; }
    busy = true; lastLive = Date.now();
    try {
      const result = await (options.analyze || analyzeIdentity)(pair, options.analyzerOptions || {});
      send(200, publicResult(result, pair, 'live'));
    } catch {
      // Never return provider messages, request headers, credentials or raw responses.
      send(502, {error: 'Gemini analysis failed or returned invalid evidence. No match is assumed. You can retry or check another note.'});
    } finally { busy = false; }
  });
}
function startLookupServer(options = {}) {
  const port = Number(process.env.FILERANG_PORT || 4317);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid FILERANG_PORT');
  const server = createLookupServer(options);
  server.on('error', () => { console.error('Cannot start the lookup prototype. Check whether its port is already in use.'); process.exitCode = 1; });
  server.listen(port, '127.0.0.1', () => console.log(`FileRang prototype: http://127.0.0.1:${port}\nSaved examples make no API calls. Stop with Ctrl+C.`));
  return server;
}
if (require.main === module) startLookupServer();
module.exports = {createLookupServer, startLookupServer};
