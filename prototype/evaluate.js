'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { analyze } = require('./topic-analysis');
const cases = require('./fixtures/topic-cases.json');
const answers = require('./fixtures/topic-answers.json');
const rows = cases.map(c => {
  const result = analyze(c.download, c.backup);
  for (const [key, text] of [['download', c.download], ['backup', c.backup]]) {
    for (const quote of result[key].evidence) assert(text.includes(quote), 'Evidence must be verbatim source text');
  }
  return { id: c.id, expected: answers[c.id], actual: result.relation, pass: result.relation === answers[c.id] };
});
const result = { method: 'local-task-phrases-v1', cases: rows.length, matched: rows.filter(r => r.pass).length,
  abstentions: rows.filter(r => r.actual === 'unclear').length,
  falseSame: rows.filter(r => r.actual === 'same' && r.expected !== 'same').length, rows,
  limitations: ['Rules and examples were authored together: this is a development set, not an independent benchmark.', 'Same task does not establish note identity.', 'Unsupported paraphrases, negation and mixed content may cause abstentions or errors.', 'Dummy notes only; no ZIP discovery, model inference, or real file writes.'] };
fs.writeFileSync(path.join(__dirname, 'evaluation-results.json'), JSON.stringify(result, null, 2) + '\n');
console.table(rows);
console.log(`${result.matched}/${result.cases} development cases matched; ${result.falseSame} false same-topic labels; ${result.abstentions} abstentions.`);
// Unknown phrasing deliberately remains a documented miss, rather than being tuned away.
assert(rows.find(r => r.id === 'unrecognized-paraphrase').actual === 'unclear');
assert.equal(result.falseSame, 0);
assert.equal(result.matched, 11);
