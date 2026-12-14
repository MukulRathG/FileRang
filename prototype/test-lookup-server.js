'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createLookupServer} = require('./lookup-server');
const report = require('./identity-v3-results.json');
async function launch(t, options = {}) {
  const server = createLookupServer(options);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => {server.closeAllConnections(); server.close(resolve);}));
  const base = `http://127.0.0.1:${server.address().port}`;
  const setup = await (await fetch(base + '/api/setup')).json();
  const post = (data, headers = {}) => fetch(base + '/api/analyze', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-FileRang-Token': setup.token, ...headers}, body: JSON.stringify(data)});
  return {base, setup, post};
}
test('all saved samples replay through v3.1, including withheld raw decisions; private fields are omitted', async t => {
  const {setup, post} = await launch(t, {liveEnabled: false});
  assert.equal(setup.samples.length, 19);
  for (const sample of setup.samples) {
    const response = await post({...sample, mode: 'saved'}); assert.equal(response.status, 200);
    const result = await response.json();
    const expected = require('./identity-v3-1-results.json').rows.find(r => r.id === sample.id);
    assert.equal(result.identity, expected.identity, sample.id);
    assert.equal(result.policyVersion, '3.1');
    assert.equal(result.rawDecision, undefined); assert.equal(result.usage, undefined);
    if (['b02','b06'].includes(sample.id)) { assert.equal(result.identity, 'unclear'); assert.equal(result.identityCheck.accepted, false); }
  }
});
test('live route uses actual wrapper and withholds unsupported Gemini match', async t => {
  let calls = 0;
  const raw = report.rows.find(r => r.id === 'b02').rawDecision;
  const {setup, post} = await launch(t, {liveEnabled: true, analyzerOptions: {
    apiKey: 'fake-test-key', model: 'gemini-test', fetch: async (url, options) => {
      calls++; assert.equal(options.headers['x-goog-api-key'], 'fake-test-key');
      assert.ok(JSON.parse(options.body).systemInstruction.parts[0].text.includes('identity'));
      return {ok: true, json: async () => ({candidates: [{finishReason: 'STOP', content: {parts: [{text: JSON.stringify(raw)}]}}]})};
    }
  }});
  const sample = setup.samples.find(s => s.id === 'b02');
  const response = await post({...sample, mode: 'live'});
  assert.equal(response.status, 200); const result = await response.json();
  assert.equal(calls, 1); assert.equal(result.identity, 'unclear'); assert.equal(result.identityCheck.triggered, true);
  assert.equal(result.mode, 'live'); assert.ok(!JSON.stringify(result).includes('fake-test-key'));
  assert.equal((await post({...sample, mode: 'live'})).status, 429);
});
test('edited samples cannot reuse saved judgments and unavailable live mode makes no requests', async t => {
  let calls = 0;
  const {setup, post} = await launch(t, {liveEnabled: false, analyze: async () => {calls++;}});
  const sample = setup.samples[0];
  assert.equal((await post({...sample, backup: sample.backup + ' Changed.', mode: 'saved'})).status, 422);
  assert.equal((await post({...sample, mode: 'live'})).status, 503); assert.equal(calls, 0);
  assert.equal((await post({...sample, download: 'x'.repeat(12001), mode: 'saved'})).status, 400);
  assert.equal((await post({...sample, mode: 'bad'})).status, 400);
});
test('cross-origin, missing-token, traversal and secret-file requests are rejected', async t => {
  const {base, setup, post} = await launch(t);
  assert.equal((await post({...setup.samples[0], mode: 'saved'}, {Origin: 'https://example.org'})).status, 403);
  assert.equal((await post({...setup.samples[0], mode: 'saved'}, {'X-FileRang-Token': ''})).status, 403);
  const hostStatus = await new Promise((resolve, reject) => {
    const req = require('node:http').get(base + '/api/setup', {headers: {Host: 'example.org'}}, res => {res.resume(); resolve(res.statusCode);});
    req.on('error', reject);
  });
  assert.equal(hostStatus, 403);
  for (const url of ['/.secrets/gemini.env.dpapi', '/model-analyzer.js', '/fixtures/identity-v3-answers.json', '/%2e%2e/.env']) {
    assert.equal((await fetch(base + url)).status, 404);
  }
  const page = await fetch(base); assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/);
});
test('provider failures return a safe error and never a successful abstention', async t => {
  const {setup, post} = await launch(t, {liveEnabled: true, analyze: async () => {throw new Error('private-key-and-note-content');}});
  const response = await post({...setup.samples[0], mode: 'live'});
  assert.equal(response.status, 502); assert.ok(!(await response.text()).includes('private-key'));
});
test('workspace APIs share request authorization and never accept arbitrary filesystem paths', async t => {
  let picks=0;
  const {base,setup} = await launch(t,{workspaceOptions:{pickFolder:async()=>{picks++;return null;}}});
  const call = (route,body,token=setup.token) => fetch(base+'/api/workspace/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-FileRang-Token':token},body:JSON.stringify(body)});
  assert.equal((await call('pick',{role:'downloads'},'')).status,403); assert.equal(picks,0);
  assert.equal((await call('pick',{role:'arbitrary-path'})).status,400); assert.equal(picks,0);
  assert.equal((await call('pick',{role:'downloads'})).status,200); assert.equal(picks,1);
  assert.equal((await call('read',{downloadId:'C:\\Windows\\secrets.txt'})).status,400);
  assert.equal((await call('recycle',{ticket:'invented',confirm:true})).status,400);
  const manifest = await fetch(base+'/manifest.webmanifest'); assert.equal(manifest.status,200);
  assert.equal((await manifest.json()).display,'standalone');
  assert.equal((await fetch(base+'/demo')).status,200);
});
