'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {applyExplicitIdentityCheck}=require('./explicit-identity-evidence-v3-1');
const {summarize}=require('./identity-evaluation');
const old=require('./identity-v3-results.json');
const pairs=[...require('./fixtures/fresh-pairs.json'),...require('./fixtures/abstention-v2-pairs.json'),...require('./fixtures/identity-v3-pairs.json')];
const answers={...require('./fixtures/fresh-answers.json'),...require('./fixtures/abstention-v2-answers.json'),...require('./fixtures/identity-v3-answers.json')};
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,file))).digest('hex');
for(const [file,hash]of Object.entries(old.metadata.hashes))assert.equal(digest(file),hash,'Original v3 sources or inputs changed');
const rows=old.rows.map(row=>{
 if(row.error)return row;
 const pair=pairs.find(p=>p.id===row.id);
 return {...row,...applyExplicitIdentityCheck(row.rawDecision,{download:pair.download,backup:pair.backup}),rawDecision:row.rawDecision,policyVersion:'3.1'};
});
const metadata={experiment:'identity-v3.1-verifier-replay',created:new Date().toISOString(),liveModelRun:false,sourceModelRun:'identity-v3-results.json',modelRequested:old.metadata.modelRequested,
 hashes:Object.fromEntries(['identity-v3-results.json','explicit-identity-evidence-v3-1.js','gemini-identity-v3-1.js','replay-identity-v3-1.js'].map(file=>[file,digest(file)])),
 caveats:['Post-run evidence-parsing correction; this replay is not a new independent model experiment.','The v3 prompt, semantic acceptance thresholds, fixtures, answers, raw generations and original report are unchanged.','Identity quotes must still be grounded; short body fragments are checked against source body, and identifiers are extracted from those quotes.','No additional API requests were made.']};
const report={metadata,planned:old.planned,remaining:old.remaining,summaries:Object.fromEntries(['regression','fresh'].map(group=>{const selected=rows.filter(r=>r.group===group);return [group,{raw:summarize(selected.map(r=>r.error?r:{...r.rawDecision,id:r.id}),answers),effective:summarize(selected,answers)}];})),rows};
fs.writeFileSync(path.join(__dirname,'identity-v3-1-results.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report.summaries,null,2));
