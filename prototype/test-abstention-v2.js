'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {applyIdentityEvidenceCheck,hasBodyEvidence}=require('./identity-evidence');
const {analyzeModel,validate}=require('./model-analyzer');
const {summary}=require('./evaluate-abstention-v2');
const pairs=require('./fixtures/fresh-pairs.json'),old=require('./comparison-gemini.json');
test('the original heading-based match is downgraded but raw output is unchanged',()=>{
 const pair=pairs.find(p=>p.id==='p12'),raw=old.model.rows.find(p=>p.id==='p12'),before=JSON.stringify(raw);
 const checked=applyIdentityEvidenceCheck(raw,pair);
 assert.equal(checked.identity,'unclear');assert.equal(checked.identityCheck.triggered,true);assert.equal(JSON.stringify(raw),before);
});
test('heading-only evidence cannot support either a match or a rejection',()=>{
 const pair={download:'# Model notes\nA substantive training explanation.',backup:'Model notes\nA different substantive explanation.'};
 for(const identity of ['possible_match','different_note']){
  const checked=applyIdentityEvidenceCheck({identity,confidence:'high',downloadEvidence:['# Model notes'],backupEvidence:['Model notes']},pair);
  assert.equal(checked.identity,'unclear');assert.equal(checked.identityCheck.sources.length,2);
 }
 assert.equal(hasBodyEvidence('# Model notes',['# Model notes']),false);
 assert.equal(hasBodyEvidence('Model notes',['Model notes']),false);
});
test('body quotes, heading-plus-body quotes and single-line prose are retained',()=>{
 assert(hasBodyEvidence('Model notes\nSpecific example Q-53 contains 24 records.',['Specific example Q-53 contains 24 records.']));
 assert(hasBodyEvidence('Model notes\nSpecific example Q-53 contains 24 records.',['Model notes\nSpecific example Q-53 contains 24 records.']));
 assert(hasBodyEvidence('Use calibration to compare the observed positive fraction.',['Use calibration to compare the observed positive fraction.']));
});
test('non-heading semantic ambiguity is left to the model instead of faking a mechanical fix',()=>{
 for(const id of ['p11','p14']){
  const raw=old.model.rows.find(r=>r.id===id),checked=applyIdentityEvidenceCheck(raw,pairs.find(r=>r.id===id));
  assert.equal(checked.identityCheck.triggered,false);assert.equal(checked.identity,raw.identity);
 }
});
test('unsupported matches and unsupported rejections are both counted on ambiguous cases',()=>{
 const result=summary([{id:'a01',identity:'possible_match',confidence:'low'},{id:'a03',identity:'different_note',confidence:'high'},{id:'a02',identity:'unclear',confidence:'low'},{id:'a04',error:'mock API error'}]);
 assert.deepEqual(result.ambiguous,{total:3,unclear:1,unsupportedMatches:1,unsupportedRejections:1,highConfidenceUnsupportedDecisions:1});
 assert.equal(result.errors,1);assert.equal(result.completed,3);
});
test('Gemini v2 uses its versioned prompt and records raw and effective decisions',async()=>{
 const pair={download:'Working with models\nBody describes calibration.',backup:'Working with models\nDetails are missing.'};
 const raw={relation:'same',identity:'possible_match',confidence:'low',explanation:'Shared heading.',downloadEvidence:['Working with models'],backupEvidence:['Working with models']};
 const result=await analyzeModel(pair,{provider:'gemini',model:'gemini-test',apiKey:'mock-key',promptVersion:'v2',fetch:async(url,options)=>{
  const body=JSON.parse(options.body);assert.equal(body.systemInstruction.parts[0].text,fs.readFileSync(path.join(__dirname,'model-prompt-v2.txt'),'utf8'));
  assert.deepEqual(JSON.parse(body.contents[0].parts[0].text),pair);
  return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(raw)}]}}]})};
 }});
 assert.equal(result.rawDecision.identity,'possible_match');assert.equal(result.identity,'unclear');assert.equal(result.identityCheck.triggered,true);
});
test('v2 permits empty evidence for unclear identity without weakening definite decisions',()=>{
 const pair={download:'A probability check.',backup:'A similar probability check.'};
 const result={relation:'same',identity:'unclear',confidence:'low',explanation:'No identity evidence.',downloadEvidence:[],backupEvidence:[]};
 assert.equal(validate(result,pair,{allowUnclearWithoutEvidence:true}).identity,'unclear');
 assert.throws(()=>validate(result,pair),/Missing decision evidence/);
 assert.throws(()=>validate({...result,identity:'possible_match'},pair,{allowUnclearWithoutEvidence:true}),/Missing decision evidence/);
 assert.throws(()=>validate({...result,identity:'different_note'},pair,{allowUnclearWithoutEvidence:true}),/Missing decision evidence/);
});
