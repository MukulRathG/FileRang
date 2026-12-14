'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {analyzeModel,modelConfig}=require('./model-analyzer');
const {summarize}=require('./identity-evaluation');
const p=require('./fixtures/fresh-pairs.json'),a=require('./fixtures/abstention-v2-pairs.json'),b=require('./fixtures/identity-v3-pairs.json');
const prior=require('./abstention-v2-results.json');
const failed=['p11','p12','p14','a01','a02','a03','a06'];
const cases=[...[...p,...a].filter(x=>failed.includes(x.id)).map(x=>({...x,group:'regression'})),...b.map(x=>({...x,group:'fresh'}))];
const answers={...require('./fixtures/fresh-answers.json'),...require('./fixtures/abstention-v2-answers.json'),...require('./fixtures/identity-v3-answers.json')};
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,file))).digest('hex');
async function run({live=false,resume=false}={}){
 const files=['model-prompt-v3.txt','explicit-identity-evidence.js','identity-evidence.js','topic-analysis.js','model-analyzer.js','identity-evaluation.js','evaluate-identity-v3.js','fixtures/identity-v3-pairs.json','fixtures/identity-v3-answers.json','fixtures/fresh-pairs.json','fixtures/fresh-answers.json','fixtures/abstention-v2-pairs.json','fixtures/abstention-v2-answers.json','abstention-v2-results.json'];
 const hashes=Object.fromEntries(files.map(file=>[file,digest(file)]));
 const manifestPath=path.join(__dirname,'fixtures/identity-v3-manifest.json');
 if(fs.existsSync(manifestPath)){
  if(JSON.stringify(JSON.parse(fs.readFileSync(manifestPath,'utf8')).hashes)!==JSON.stringify(hashes))throw new Error('Frozen v3 sources or inputs changed. Create a new version.');
 }else{
  if(live)throw new Error('Freeze the v3 experiment offline first.');
  fs.writeFileSync(manifestPath,JSON.stringify({experiment:'identity-v3',hashes},null,2)+'\n');
 }
 const output=path.join(__dirname,'identity-v3-results.json'),config=live?modelConfig():null;
 if(live&&(config.provider!=='gemini'||!process.env.GEMINI_API_KEY))throw new Error('Use the encrypted Gemini launcher for this experiment.');
 const metadata={experiment:'identity-v3',created:new Date().toISOString(),hashes,modelRequested:config?.model||null,liveModelRun:live,paceMs:5000,caveats:['Seven selected v2 failures are regression checks, not independent validation.','Fresh notes and answer keys were authored by the same assistant before the run.','Typed model claims are checked independently; the code check is conservative and bounded, not proof of real note identity.','Raw and effective judgments are scored separately; model confidence is uncalibrated.']};
 let rows=[];
 if(resume){
  const saved=JSON.parse(fs.readFileSync(output,'utf8'));
  if(!live||saved.metadata.modelRequested!==config.model||JSON.stringify(saved.metadata.hashes)!==JSON.stringify(hashes))throw new Error('Resume configuration mismatch.');
  if(!Array.isArray(saved.rows)||new Set(saved.rows.map(r=>r.id)).size!==saved.rows.length||saved.rows.some(r=>!cases.some(p=>p.id===r.id)))throw new Error('Invalid saved comparison rows.');
  rows=saved.rows;metadata.firstRunCreated=saved.metadata.firstRunCreated||saved.metadata.created;
 }
 const rawRows=group=>rows.filter(r=>r.group===group).map(r=>r.error?r:{...r.rawDecision,id:r.id});
 const report=()=>({metadata,planned:cases.length,remaining:cases.length-rows.filter(r=>!r.error).length,priorRegression:{summary:summarize(prior.rows.filter(r=>failed.includes(r.id)),answers),rows:prior.rows.filter(r=>failed.includes(r.id))},summaries:Object.fromEntries(['regression','fresh'].map(group=>[group,{raw:summarize(rawRows(group),answers),effective:summarize(rows.filter(r=>r.group===group),answers)}])),rows});
 const save=()=>fs.writeFileSync(output,JSON.stringify(report(),null,2)+'\n');
 if(!live){if(fs.existsSync(output)&&JSON.parse(fs.readFileSync(output,'utf8')).metadata.liveModelRun)throw new Error('Refusing to overwrite live v3 results.');save();console.log(`Frozen v3: ${failed.length} regression cases, ${b.length} fresh pairs. No model calls.`);return;}
 save();let lastRequest=0;
 for(const pair of cases){
  const index=rows.findIndex(r=>r.id===pair.id);if(index>=0&&!rows[index].error)continue;
  const pause=Math.max(0,5000-(Date.now()-lastRequest));if(pause)await new Promise(resolve=>setTimeout(resolve,pause));lastRequest=Date.now();
  let row;
  try{row={id:pair.id,group:pair.group,...await analyzeModel({download:pair.download,backup:pair.backup},{provider:'gemini',promptVersion:'v3'})};}
  catch(error){row={id:pair.id,group:pair.group,error:error.message,...(error.apiError?{apiError:error.apiError}:{})};}
  if(index>=0){row.previousAttempts=[...(rows[index].previousAttempts||[]),{error:rows[index].error,apiError:rows[index].apiError}];rows[index]=row;}else rows.push(row);
  save();console.log(`${rows.filter(r=>!r.error).length}/${cases.length}: ${pair.id} ${row.error?'error':'complete'}`);
  if(/HTTP (400|401|403|404|429)|fetch failed/i.test(row.error||''))break;
 }
 console.log(JSON.stringify(report().summaries,null,2));
}
if(require.main===module)run({live:process.argv.includes('--live'),resume:process.argv.includes('--resume')}).catch(error=>{console.error(error.message);process.exitCode=1;});
