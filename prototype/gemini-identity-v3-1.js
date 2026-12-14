'use strict';
const {analyzeModel}=require('./model-analyzer');
const {applyExplicitIdentityCheck}=require('./explicit-identity-evidence-v3-1');
async function analyzeIdentity(pair,options={}){
 const generated=await analyzeModel(pair,{...options,provider:'gemini',promptVersion:'v3'});
 return {...generated,...applyExplicitIdentityCheck(generated.rawDecision,pair),rawDecision:generated.rawDecision,policyVersion:'3.1'};
}
module.exports={analyzeIdentity};
