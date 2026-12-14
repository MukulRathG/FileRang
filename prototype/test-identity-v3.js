'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {applyExplicitIdentityCheck}=require('./explicit-identity-evidence');
const {analyzeModel}=require('./model-analyzer');
const {summarize}=require('./identity-evaluation');
const fresh=require('./fixtures/identity-v3-pairs.json');
const old=[...require('./fixtures/fresh-pairs.json'),...require('./fixtures/abstention-v2-pairs.json')];
const body=s=>s.split('\n').slice(1).join('\n')||s;
function claim(pair,kind,identity='possible_match',anchors=[]){return {relation:'same',identity,confidence:'high',explanation:'Mock claim.',downloadEvidence:[body(pair.download)],backupEvidence:[body(pair.backup)],identityEvidence:{kind,downloadQuote:body(pair.download),backupQuote:body(pair.backup),anchors}};}
test('generic body quotes do not become identity evidence merely by naming a category',()=>{
 const pair=old.find(p=>p.id==='p14');
 for(const kind of ['none','shared_source_and_content','shared_worked_example','distinctive_shared_passage'])assert.equal(applyExplicitIdentityCheck(claim(pair,kind),pair).identity,'unclear');
});
test('placeholders and mixed fragments cannot support rejections through task labels alone',()=>{
 for(const id of ['p11','p12','a01','a03']){const pair=old.find(p=>p.id===id);assert.equal(applyExplicitIdentityCheck(claim(pair,'different_tasks','different_note'),pair).identity,'unclear');}
});
test('shared source plus corroborating content is accepted; identifier-only evidence is not',()=>{
 const pair=fresh.find(p=>p.id==='b07'),raw=claim(pair,'shared_source_and_content','possible_match',[{download:'CB-64',backup:'CB-64'}]);
 assert.equal(applyExplicitIdentityCheck(raw,pair).identity,'possible_match');
 const thin=fresh.find(p=>p.id==='b04');assert.equal(applyExplicitIdentityCheck(claim(thin,'shared_source_and_content','possible_match',[{download:'WK-57',backup:'WK-57'}]),thin).identity,'unclear');
});
test('long distinctive body passage and paired worked-example quantities can support matches',()=>{
 const passage=fresh.find(p=>p.id==='b08');assert.equal(applyExplicitIdentityCheck(claim(passage,'distinctive_shared_passage'),passage).identity,'possible_match');
 const numeric=fresh.find(p=>p.id==='b09');assert.equal(applyExplicitIdentityCheck(claim(numeric,'shared_worked_example','possible_match',[{download:'17',backup:'17'},{download:'3',backup:'3'}]),numeric).identity,'possible_match');
});
test('date parts, duplicated numeric anchors and invented source anchors are rejected',()=>{
 const dates=fresh.find(p=>p.id==='b05');assert.equal(applyExplicitIdentityCheck(claim(dates,'shared_worked_example','possible_match',[{download:'2026',backup:'2026'},{download:'10',backup:'10'}]),dates).identity,'unclear');
 const numeric=fresh.find(p=>p.id==='b09');assert.equal(applyExplicitIdentityCheck(claim(numeric,'shared_worked_example','possible_match',[{download:'17',backup:'17'},{download:'17',backup:'17'}]),numeric).identity,'unclear');
 const pair=fresh.find(p=>p.id==='b07');assert.equal(applyExplicitIdentityCheck(claim(pair,'shared_source_and_content','possible_match',[{download:'FAKE-82',backup:'FAKE-82'}]),pair).identity,'unclear');
});
test('independent sources and independently recognized different tasks support rejections',()=>{
 const sources=fresh.find(p=>p.id==='b10');assert.equal(applyExplicitIdentityCheck(claim(sources,'independent_sources','different_note',[{download:'RW-46',backup:'IN-83'}]),sources).identity,'different_note');
 for(const id of ['b11','b12']){const pair=fresh.find(p=>p.id===id);assert.equal(applyExplicitIdentityCheck(claim(pair,'different_tasks','different_note'),pair).identity,'different_note');}
 const conflict=fresh.find(p=>p.id==='b12');assert.equal(applyExplicitIdentityCheck(claim(conflict,'shared_source_and_content','possible_match',[{download:'LP-62',backup:'LP-62'}]),conflict).identity,'unclear');
});
test('missing evidence defaults to unclear without overwriting the raw model claim',()=>{
 const pair=fresh[0],raw=claim(pair,'none');raw.downloadEvidence=[];raw.backupEvidence=[];const snapshot=JSON.stringify(raw);
 assert.equal(applyExplicitIdentityCheck(raw,pair).identity,'unclear');assert.equal(JSON.stringify(raw),snapshot);
});
test('Gemini v3 requests typed evidence and records unsupported raw decisions separately',async()=>{
 const pair=fresh[0],raw=claim(pair,'none');raw.downloadEvidence=[];raw.backupEvidence=[];
 const result=await analyzeModel({download:pair.download,backup:pair.backup},{provider:'gemini',model:'gemini-test',apiKey:'mock',promptVersion:'v3',fetch:async(url,options)=>{
  const request=JSON.parse(options.body);assert.equal(request.systemInstruction.parts[0].text,fs.readFileSync(path.join(__dirname,'model-prompt-v3.txt'),'utf8'));assert(request.generationConfig.responseJsonSchema.required.includes('identityEvidence'));assert(!request.contents[0].parts[0].text.includes('expected'));
  return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(raw)}]}}]})};
 }});
 assert.equal(result.rawDecision.identity,'possible_match');assert.equal(result.identity,'unclear');assert.equal(result.identityCheck.triggered,true);
});
test('scoring separates unsupported positive and negative decisions from abstentions and errors',()=>{
 const answers={x:{identity:'unclear'},y:{identity:'unclear'},z:{identity:'different_note'},q:{identity:'possible_match'},e:{identity:'unclear'}};
 const result=summarize([{id:'x',identity:'possible_match',confidence:'high'},{id:'y',identity:'different_note',confidence:'medium'},{id:'z',identity:'unclear',confidence:'low'},{id:'q',identity:'unclear',confidence:'low'},{id:'e',error:'mock'}],answers);
 assert.equal(result.ambiguous.unsupportedMatches,1);assert.equal(result.ambiguous.unsupportedRejections,1);assert.equal(result.errors,1);assert.equal(result.genuineMatches.missedAsUnclear,1);assert.equal(result.knownDifferent.wrongMatches,0);
});
