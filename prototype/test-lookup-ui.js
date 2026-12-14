'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const {applyExplicitIdentityCheck} = require('./explicit-identity-evidence-v3-1');
const report = require('./identity-v3-results.json');
const samples = require('./fixtures/identity-v3-pairs.json');
const {describe} = require('./topic-analysis');
// A minimal DOM double tests application state transitions, without a browser or network.
async function ui() {
  const elements = new Map();
  const element = () => ({value: '', checked: false, disabled: false, hidden: false, textContent: '', dataset: {}, children: [],
    replaceChildren() {this.children = [];}, append(child) {this.children.push(child);}, setAttribute(name, value) {this[name] = value;},
    querySelector() {return this.children[0];}, focus() {}});
  const get = id => {if (!elements.has(id)) elements.set(id, element()); return elements.get(id);};
  get('comparison-set').value = 'saved';
  let resolveRequest;
  const context = vm.createContext({document: {getElementById: get, createElement: element}, Date, setInterval() {},
    fetch: async url => url === '/api/setup'
      ? {ok: true, json: async () => ({token: 'dummy-token', liveEnabled: true, samples, practice: require('./lookup-practice.json')})}
      : new Promise(resolve => {resolveRequest = resolve;})
  });
  vm.runInContext(fs.readFileSync(require.resolve('./lookup-ui.js'), 'utf8'), context);
  await new Promise(resolve => setImmediate(resolve));
  function result(id) {
    const pair = samples.find(s => s.id === id);
    const checked = applyExplicitIdentityCheck(report.rows.find(r => r.id === id).rawDecision, pair);
    return {...checked, mode: 'saved', policyVersion: '3.1', downloadSubject: describe(pair.download).subject, backupSubject: describe(pair.backup).subject};
  }
  return {get, finish(data, ok = true) {resolveRequest({ok, json: async () => data});}, result};
}
test('confirmation requires analyzed current content, recognition and confidence; editing clears it', async () => {
  const {get, finish, result} = await ui();
  assert.equal(get('confirm').disabled, true);
  const pending = get('saved').onclick(); finish(result('b09')); await pending;
  assert.match(get('topic-label').textContent, /Same topic/);
  assert.match(get('identity-label').textContent, /Possible corresponding/);
  assert.equal(get('confirm').disabled, true);
  get('recognize').checked = true; get('recognize').onchange(); assert.equal(get('confirm').disabled, true);
  get('confidence').value = 'Confident'; get('confidence').onchange(); assert.equal(get('confirm').disabled, false);
  get('confirm').onclick(); assert.match(get('outcome').textContent, /selected this pair/);
  assert.equal(get('confirm').disabled, true);
  get('backup').value += ' changed'; get('backup').oninput();
  assert.equal(get('confirm').disabled, true); assert.equal(get('recognize').checked, false);
  assert.equal(get('confidence').value, ''); assert.equal(get('evidence-panel').hidden, true);
});
test('a late response cannot label edited notes or enable confirmation', async () => {
  const {get, finish, result} = await ui();
  const pending = get('live').onclick();
  get('download').value += ' changed'; get('download').oninput();
  finish(result('b09')); await pending;
  assert.equal(get('topic-label').textContent, 'Topic not analyzed');
  assert.equal(get('confirm').disabled, true); assert.equal(get('recognize').disabled, true);
  assert.match(get('status').textContent, /Notes changed/);
});
test('unsupported raw match is displayed as unclear and an error leaves confirmation disabled', async () => {
  const {get, finish, result} = await ui();
  get('samples').children.find(b => b.dataset.id === 'b02').onclick();
  let pending = get('saved').onclick(); finish(result('b02')); await pending;
  assert.equal(get('identity-label').textContent, 'Note identity unclear');
  assert.match(get('identity-evidence').textContent, /unsupported model decision was withheld/);
  assert.equal(get('confirm').textContent, 'Confirm despite identity warning');
  pending = get('saved').onclick(); finish({error: 'Safe error'}, false); await pending;
  assert.equal(get('confirm').disabled, true); assert.equal(get('recognize').disabled, true);
  assert.equal(get('status').textContent, 'Safe error');
});
test('original practice keeps one download across candidates; ZIP copy changes clear analysis', async () => {
  const {get, finish, result} = await ui();
  const pending = get('saved').onclick();
  get('comparison-set').value = 'practice'; get('comparison-set').onchange();
  const download = get('download').value;
  assert.equal(get('samples').children.length, 3);
  get('samples').children.find(b => b.dataset.id === 'reliability').onclick();
  assert.equal(get('download').value, download); const folder = get('backup').value;
  get('copy').value = 'zip'; get('copy').onchange();
  assert.notEqual(get('backup').value, folder); assert.match(get('path').textContent, /zip/);
  finish(result('b09')); await pending;
  assert.equal(get('confirm').disabled, true); assert.equal(get('topic-label').textContent, 'Topic not analyzed');
});
