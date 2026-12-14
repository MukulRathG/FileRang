'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {applyExplicitIdentityCheck}=require('./explicit-identity-evidence-v3-1');
const previous=require('./identity-v3-results.json');
const pairs=require('./fixtures/identity-v3-pairs.json');
test('grounded punctuation-free body quote fragments remain usable',()=>{
 const raw=previous.rows.find(r=>r.id==='b09').rawDecision,pair=pairs.find(p=>p.id==='b09');
 const checked=applyExplicitIdentityCheck(raw,pair);
 assert.equal(checked.identity,'possible_match');assert.equal(checked.identityCheck.accepted,true);
 assert.equal(raw.identityEvidence.downloadQuote.endsWith('.'),false);
});
test('quoted source IDs and independent-source statement can be extracted without duplicate anchors',()=>{
 const raw=previous.rows.find(r=>r.id==='b10').rawDecision,pair=pairs.find(p=>p.id==='b10');
 assert.deepEqual(raw.identityEvidence.anchors,[]);
 assert.equal(applyExplicitIdentityCheck(raw,pair).identity,'different_note');
 const invented={...raw,identityEvidence:{...raw.identityEvidence,anchors:[{download:'FAKE-94',backup:'FAKE-83'}]}};
 assert.equal(applyExplicitIdentityCheck(invented,pair).identity,'unclear');
});
test('v3.1 still rejects the short generic passage and unsupported task rejection',()=>{
 for(const id of ['b02','b06']){
  const raw=previous.rows.find(r=>r.id===id).rawDecision;
  assert.equal(applyExplicitIdentityCheck(raw,pairs.find(p=>p.id===id)).identity,'unclear');
 }
});
test('no-evidence and heading-only claims still default to unclear',()=>{
 const pair={download:'Model notes\nA body sentence.',backup:'Model notes\nAnother body sentence.'};
 const raw={relation:'same',identity:'possible_match',confidence:'high',explanation:'Same heading.',downloadEvidence:['Model notes'],backupEvidence:['Model notes'],identityEvidence:{kind:'shared_source_and_content',downloadQuote:'Model notes',backupQuote:'Model notes',anchors:[]}};
 assert.equal(applyExplicitIdentityCheck(raw,pair).identity,'unclear');
 assert.equal(applyExplicitIdentityCheck({...raw,identityEvidence:{...raw.identityEvidence,kind:'none'}},pair).identity,'unclear');
});
