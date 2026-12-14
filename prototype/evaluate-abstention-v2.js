'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {analyzeModel,modelConfig}=require('./model-analyzer');
const {applyIdentityEvidenceCheck}=require('./identity-evidence');
const oldPairs=require('./fixtures/fresh-pairs.json'),oldAnswers=require('./fixtures/fresh-answers.json');
const freshPairs=require('./fixtures/abstention-v2-pairs.json'),freshAnswers=require('./fixtures/abstention-v2-answers.json');
const oldReport=require('./comparison-gemini.json');
const cases=[...oldPairs.filter(p=>['p11','p12','p14'].includes(p.id)).map(p=>({...p,group:'regression'})),...freshPairs.map(p=>({...p,group:'fresh'}))];
const answers={...oldAnswers,...freshAnswers};
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,file))).digest('hex');
function summary(rows){
 const ok=rows.filter(r=>!r.error),ambiguous=ok.filter(r=>answers[r.id].identity==='unclear');
 return {attempted:rows.length,completed:ok.length,errors:rows.length-ok.length,
  identityAgreement:{correct:ok.filter(r=>r.identity===answers[r.id].identity).length,total:ok.length},
  ambiguous:{total:ambiguous.length,unclear:ambiguous.filter(r=>r.identity==='unclear').length,unsupportedMatches:ambiguous.filter(r=>r.identity==='possible_match').length,unsupportedRejections:ambiguous.filter(r=>r.identity==='different_note').length,highConfidenceUnsupportedDecisions:ambiguous.filter(r=>r.identity!=='unclear'&&r.confidence==='high').length},
  genuineMatches:{total:ok.filter(r=>answers[r.id].identity==='possible_match').length,recognized:ok.filter(r=>answers[r.id].identity==='possible_match'&&r.identity==='possible_match').length},
  knownDifferent:{total:ok.filter(r=>answers[r.id].identity==='different_note').length,correctRejections:ok.filter(r=>answers[r.id].identity==='different_note'&&r.identity==='different_note').length,wrongMatches:ok.filter(r=>answers[r.id].identity==='different_note'&&r.identity==='possible_match').length},
  headingDowngrades:ok.filter(r=>r.identityCheck?.triggered).length};
}
async function run({live=false,resume=false}={}){
 const files=['model-prompt-v2.txt','identity-evidence.js','fixtures/abstention-v2-pairs.json','fixtures/abstention-v2-answers.json','fixtures/fresh-pairs.json','fixtures/fresh-answers.json','comparison-gemini.json'];
 const hashes=Object.fromEntries(files.map(f=>[f,digest(f)]));
 const manifestPath=path.join(__dirname,'fixtures/abstention-v2-manifest.json');
 if(fs.existsSync(manifestPath)){
  if(JSON.stringify(JSON.parse(fs.readFileSync(manifestPath,'utf8')).hashes)!==JSON.stringify(hashes))throw new Error('Frozen v2 experiment inputs changed. Use a new version.');
 }else{
  if(live)throw new Error('Freeze the experiment with an offline run before model requests.');
  fs.writeFileSync(manifestPath,JSON.stringify({experiment:'abstention-v2',hashes},null,2)+'\n');
 }
 const output=path.join(__dirname,'abstention-v2-results.json');
 const config=live?modelConfig():null;
 if(live&&(config.provider!=='gemini'||!process.env.GEMINI_API_KEY))throw new Error('This experiment requires the encrypted Gemini launcher.');
 let rows=[];
 const replay=oldReport.model.rows.filter(r=>['p11','p12','p14'].includes(r.id)).map(raw=>{const pair=oldPairs.find(p=>p.id===raw.id);return {...applyIdentityEvidenceCheck(raw,pair),id:raw.id,group:'regression',rawDecision:raw};});
 const metadata={experiment:'abstention-v2',created:new Date().toISOString(),hashes,adapterSha256:digest('model-analyzer.js'),modelRequested:config?.model||null,
  liveModelRun:live,paceMs:4500,notes:['Regression examples are prompt-development checks.','Fresh dummy cases were authored by the same assistant before the run; they are not independent validation.','Raw model judgments and post-check judgments are reported separately.','Confidence is self-reported; downgrade confidence is a conservative fallback.']};
 if(resume){
  const saved=JSON.parse(fs.readFileSync(output,'utf8'));
  if(!live||saved.metadata.modelRequested!==config.model||JSON.stringify(saved.metadata.hashes)!==JSON.stringify(hashes))throw new Error('Resume configuration mismatch.');
  rows=saved.rows;
  metadata.firstRunCreated=saved.metadata.firstRunCreated||saved.metadata.created;
  metadata.priorAdapterHashes=[...(saved.metadata.priorAdapterHashes||[]),saved.metadata.adapterSha256].filter(Boolean);
 }
 function report(){return {metadata,originalRegression:oldReport.model.rows.filter(r=>['p11','p12','p14'].includes(r.id)),guardOnlyReplay:replay,
  status:live?'live':'not_run',planned:cases.length,remaining:cases.length-rows.filter(r=>!r.error).length,
  summaries:Object.fromEntries(['regression','fresh'].map(group=>{const subset=rows.filter(r=>r.group===group);return [group,{raw:summary(subset.map(r=>r.error?r:{...r.rawDecision,id:r.id})),effective:summary(subset)}];})),rows};}
 function save(){fs.writeFileSync(output,JSON.stringify(report(),null,2)+'\n');}
 if(!live){if(fs.existsSync(output)&&JSON.parse(fs.readFileSync(output,'utf8')).metadata.liveModelRun)throw new Error('Refusing to overwrite a live v2 report with an offline report.');save();console.log('Frozen v2 experiment: 3 regression cases and 12 fresh cases. No model calls.');return;}
 save();let lastRequest=0;
 for(const pair of cases){
  const index=rows.findIndex(r=>r.id===pair.id);if(index>=0&&!rows[index].error)continue;
  const pause=Math.max(0,4500-(Date.now()-lastRequest));if(pause)await new Promise(resolve=>setTimeout(resolve,pause));lastRequest=Date.now();
  let row;
  try{row={id:pair.id,group:pair.group,...await analyzeModel({download:pair.download,backup:pair.backup},{provider:'gemini',promptVersion:'v2'})};}
  catch(error){row={id:pair.id,group:pair.group,error:error.message,...(error.apiError?{apiError:error.apiError}:{})};}
  if(index>=0){row.previousAttempts=[...(rows[index].previousAttempts||[]),{error:rows[index].error,apiError:rows[index].apiError}];rows[index]=row;}else rows.push(row);
  save();console.log(`${rows.filter(r=>!r.error).length}/${cases.length}: ${pair.id} ${row.error?'error':'complete'}`);
  if(/HTTP (400|401|403|404|429)|fetch failed/i.test(row.error||''))break;
 }
 console.log(JSON.stringify(report().summaries,null,2));
}
if(require.main===module)run({live:process.argv.includes('--live'),resume:process.argv.includes('--resume')}).catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={summary};
