'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { analyze } = require('./topic-analysis');
const { analyzeModel, modelConfig } = require('./model-analyzer');
const pairs = require('./fixtures/fresh-pairs.json');
const answers = require('./fixtures/fresh-answers.json');
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const ratio = (numerator, denominator) => ({ numerator, denominator, rate: denominator ? numerator / denominator : null });
function summarize(rows) {
  const ok = rows.filter(r => !r.error), negative = ok.filter(r => answers[r.id].identity === 'different_note');
  const high = ok.filter(r => r.identity === 'possible_match' && r.confidence === 'high');
  return { attempted: rows.length, completed: ok.length, errors: rows.length - ok.length,
    topicAgreement: ratio(ok.filter(r => r.relation === answers[r.id].relation).length, ok.length),
    identityAgreement: ratio(ok.filter(r => r.identity === answers[r.id].identity).length, ok.length),
    wrongMatchSuggestions: ratio(negative.filter(r => r.identity === 'possible_match').length, negative.length),
    highConfidenceWrongMatches: ok.some(r => r.confidence !== null) ? ratio(negative.filter(r => r.identity === 'possible_match' && r.confidence === 'high').length, negative.length) : null,
    errorsAmongHighConfidenceSuggestions: ok.some(r => r.confidence !== null) ? ratio(high.filter(r => answers[r.id].identity === 'different_note').length, high.filter(r => answers[r.id].identity !== 'unclear').length) : null,
    unsupportedHighConfidenceSuggestions: high.filter(r => answers[r.id].identity === 'unclear').length,
    identityAbstentions: ok.filter(r => r.identity === 'unclear').length,
    topicAbstentions: ok.filter(r => r.relation === 'unclear').length };
}
async function run(live = false, options = {}) {
  const config = live ? modelConfig() : null;
  const metadata = { dataset: 'fresh-pairs-v1', created: new Date().toISOString(), liveModelRun: live,
    modelRequested: config?.model || null, provider: config?.provider || null,
    hashes: Object.fromEntries(['topic-analysis.js','model-prompt.txt','fixtures/fresh-pairs.json','fixtures/fresh-answers.json'].map(f => [f, hash(fs.readFileSync(path.join(__dirname,f)))])),
    caveats: ['Fresh relative to prior examples; authored by the same assistant, not independently held out.', 'High confidence means self-reported high on a possible-match identity suggestion.', 'Baseline has no confidence output: its high-confidence rate is unavailable.', 'Errors are counted separately, not treated as safe abstentions.', 'Counts are small, examples curated and correlated; no population error-rate claim.'] };
  const manifestPath = path.join(__dirname, 'fixtures/fresh-manifest.json');
  if (fs.existsSync(manifestPath)) {
    const frozen = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (JSON.stringify(frozen.hashes) !== JSON.stringify(metadata.hashes)) throw new Error('Frozen inputs, answer key, baseline or prompt changed. Create an explicitly versioned new dataset instead of reusing this comparison.');
  } else {
    if (live) throw new Error('Run the baseline first to freeze the comparison inputs.');
    fs.writeFileSync(manifestPath, JSON.stringify({ dataset: metadata.dataset, hashes: metadata.hashes },null,2)+'\n');
  }
  const baseline = pairs.map(pair => {
    const result = analyze(pair.download, pair.backup);
    return { id: pair.id, relation: result.relation, identity: result.relation === 'same' ? 'possible_match' : result.relation === 'unclear' ? 'unclear' : 'different_note', confidence: null, explanation: result.reason };
  });
  let model = [];
  const report = () => ({ metadata, baseline: { summary: summarize(baseline), rows: baseline }, model: live ? { plannedPairs: pairs.length, notAttempted: pairs.length-model.length, summary: summarize(model), rows: model } : { status: 'not_run', reason: 'No live model requested; no model outputs have been generated.' } });
  const output = path.join(__dirname, live ? config.provider!=='openai' ? `comparison-${config.provider}.json` : 'comparison-live.json' : 'comparison-baseline.json');
  if (live && !config.local && !process.env[config.provider==='gemini'?'GEMINI_API_KEY':'OPENAI_API_KEY']) throw new Error('Configure the selected provider API key locally. No live requests made.');
  if(options.resume){
    if(!live || !fs.existsSync(output)) throw new Error('No matching live report to resume.');
    const previous=JSON.parse(fs.readFileSync(output,'utf8'));
    if(previous.metadata.provider!==config.provider || previous.metadata.modelRequested!==config.model || JSON.stringify(previous.metadata.hashes)!==JSON.stringify(metadata.hashes)) throw new Error('Cannot resume a different model, dataset or prompt.');
    if(!Array.isArray(previous.model?.rows) || new Set(previous.model.rows.map(r=>r.id)).size!==previous.model.rows.length || previous.model.rows.some(r=>!pairs.some(p=>p.id===r.id))) throw new Error('Invalid saved comparison rows.');
    model=previous.model.rows;
    metadata.firstRunCreated=previous.metadata.firstRunCreated||previous.metadata.created;
    metadata.resumedAt=metadata.created;
  }
  fs.writeFileSync(output, JSON.stringify(report(),null,2)+'\n');
  if (live) for (const pair of pairs) {
    const existing=model.findIndex(r=>r.id===pair.id);
    if(existing>=0 && !model[existing].error) continue;
    const previousAttempts=existing>=0?[...(model[existing].previousAttempts||[]),{error:model[existing].error,apiError:model[existing].apiError}]:[];
    let row;
    try { row={ id: pair.id, ...await analyzeModel({ download: pair.download, backup: pair.backup }) }; }
    catch (error) { row={ id: pair.id, error: error.message, ...(error.apiError ? { apiError: error.apiError } : {}) }; }
    if(previousAttempts.length) row.previousAttempts=previousAttempts;
    if(existing>=0)model[existing]=row;else model.push(row);
    fs.writeFileSync(output, JSON.stringify(report(),null,2)+'\n');
    console.log(`${model.length}/${pairs.length}: ${pair.id} ${row.error ? 'error' : 'complete'}`);
    if (/HTTP (400|401|403|404|429)|fetch failed/i.test(row.error || '')) {
      console.log('Stopped after a connection, configuration or account error; remaining cases are not attempted.');
      break;
    }
  }
  console.log(JSON.stringify({ baseline: summarize(baseline), model: live ? summarize(model) : 'not run' },null,2));
  return report();
}
if (require.main === module) run(process.argv.includes('--live'),{resume:process.argv.includes('--resume')}).catch(error => { console.error(error.message); process.exitCode=1; });
module.exports = { summarize, run };
