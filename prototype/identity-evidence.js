'use strict';
const normalize = text => String(text).trim().replace(/^#{1,6}\s+/, '').replace(/\s+/g, ' ').toLowerCase();
function splitNote(text) {
  const lines=String(text).trim().split(/\r?\n/);
  // Plain-text heading convention: short, unpunctuated first line before body.
  // A single-line sentence remains body; this intentionally does not guess every heading.
  const first=lines[0]||'';
  const heading=/^#{1,6}\s+/.test(first)|| (first.split(/\s+/).length<=12 && !/[.!?;]$/.test(first));
  return {heading:heading?first:'',body:heading?lines.slice(1).join('\n').trim():String(text).trim()};
}
function hasBodyEvidence(text,quotes) {
  const source=splitNote(text);
  return quotes.some(quote=>{
    if(source.heading && normalize(quote)===normalize(source.heading))return false;
    const candidate=splitNote(quote).body;
    return candidate.trim().length>0 && source.body.includes(candidate) && (!source.heading||normalize(candidate)!==normalize(source.heading));
  });
}
function applyIdentityEvidenceCheck(result,pair) {
  if(result.identity==='unclear')return {...result,identityCheck:{triggered:false}};
  const missing=['download','backup'].filter(key=>!hasBodyEvidence(pair[key],result[key+'Evidence']));
  if(!missing.length)return {...result,identityCheck:{triggered:false}};
  return {...result,identity:'unclear',confidence:'low',
    explanation:`The quoted evidence for ${missing.join(' and ')} does not include body content beyond its heading. Note identity remains unclear; inspect a substantive section.`,
    identityCheck:{triggered:true,reason:'heading_only_or_missing_body_evidence',sources:missing}};
}
module.exports={splitNote,hasBodyEvidence,applyIdentityEvidenceCheck};
