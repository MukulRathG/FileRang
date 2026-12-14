'use strict';
function summarize(rows,answers){
 const ok=rows.filter(r=>!r.error);
 for(const row of rows)if(!answers[row.id])throw new Error('Missing answer key entry');
 const ambiguous=ok.filter(r=>answers[r.id].identity==='unclear'),matches=ok.filter(r=>answers[r.id].identity==='possible_match'),different=ok.filter(r=>answers[r.id].identity==='different_note');
 return {attempted:rows.length,completed:ok.length,errors:rows.length-ok.length,
  identityAgreement:{correct:ok.filter(r=>r.identity===answers[r.id].identity).length,total:ok.length},
  ambiguous:{total:ambiguous.length,unclear:ambiguous.filter(r=>r.identity==='unclear').length,unsupportedMatches:ambiguous.filter(r=>r.identity==='possible_match').length,unsupportedRejections:ambiguous.filter(r=>r.identity==='different_note').length,highConfidenceUnsupportedDecisions:ambiguous.filter(r=>r.identity!=='unclear'&&r.confidence==='high').length},
  genuineMatches:{total:matches.length,recognized:matches.filter(r=>r.identity==='possible_match').length,missedAsUnclear:matches.filter(r=>r.identity==='unclear').length,wrongRejections:matches.filter(r=>r.identity==='different_note').length},
  knownDifferent:{total:different.length,correctRejections:different.filter(r=>r.identity==='different_note').length,wrongMatches:different.filter(r=>r.identity==='possible_match').length,highConfidenceWrongMatches:different.filter(r=>r.identity==='possible_match'&&r.confidence==='high').length},
  policyDowngrades:ok.filter(r=>r.identityCheck?.triggered).length};
}
module.exports={summarize};
