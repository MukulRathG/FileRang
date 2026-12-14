'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { analyzeModel, modelConfig } = require('./model-analyzer');
const pair = require('./fixtures/fresh-pairs.json')[0];
(async () => {
  const config=modelConfig();
  const result = { checkedAt: new Date().toISOString(), model: config.model, provider:config.provider, credentialsSource: 'encrypted Windows configuration' };
  try {
    await analyzeModel({ download: pair.download, backup: pair.backup });
    result.ready = true;
  } catch (error) {
    result.ready = false;
    result.error = error.apiError || { category: 'connection_or_validation_error' };
  }
  fs.writeFileSync(path.join(__dirname,config.provider==='gemini'?'api-diagnostic-gemini.json':'api-diagnostic.json'), JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result,null,2));
})();
