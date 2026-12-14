'use strict';
const {splitNote}=require('./identity-evidence');
// Detect headings in the source, not in a short, punctuation-free quote fragment.
function hasBodyEvidence(text,quotes){
 const source=splitNote(text),normalize=s=>s.trim().replace(/^#{1,6}\s+/,'').replace(/\s+/g,' ').toLowerCase();
 return quotes.some(quote=>{
  if(!source.body||normalize(quote)===normalize(source.heading))return false;
  if(source.body.includes(quote.trim()))return true;
  const fragment=splitNote(quote).body;
  return !!fragment&&source.body.includes(fragment);
 });
}
const {describe}=require('./topic-analysis');
const kinds=['none','shared_source_and_content','shared_worked_example','distinctive_shared_passage','independent_sources','different_tasks'];
const evidenceSchema={type:'object',additionalProperties:false,properties:{
 kind:{type:'string',enum:kinds},downloadQuote:{type:'string'},backupQuote:{type:'string'},
 anchors:{type:'array',items:{type:'object',additionalProperties:false,properties:{download:{type:'string'},backup:{type:'string'}},required:['download','backup']}}
},required:['kind','downloadQuote','backupQuote','anchors']};
const words=s=>(String(s).toLowerCase().match(/[a-z0-9]+(?:[._-][a-z0-9]+)*/g)||[]);
const stop=new Set(('a an the and or of to in on for with from by as is are be at this that these those it its use using check checking compare comparing note notes model models prediction predictions predicted probability probabilities score scores observed positive positives negative negatives rate rates fraction fractions task tasks study project source experiment worksheet workbook example examples content calibration reliability learning threshold cutoff training evaluation review independent independently authored written').split(' '));
const isId=s=>/^[A-Za-z][A-Za-z0-9]{0,15}[-_][A-Za-z0-9_-]{1,20}$/.test(s)&&/\d/.test(s);
const sourceIds=text=>[...new Set((text.match(/\b[A-Za-z][A-Za-z0-9]{0,15}[-_][A-Za-z0-9_-]{1,20}\b/g)||[]).filter(isId))];
const tokenPresent=(text,token)=>{
 const escaped=token.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const numeric=/^\d/.test(token);
 return new RegExp(numeric?'(?<![A-Za-z0-9.])'+escaped+'(?![A-Za-z0-9]|\\.\\d)':'(?<![A-Za-z0-9_-])'+escaped+'(?![A-Za-z0-9_-])').test(text);
};
const informative=s=>new Set(words(s).filter(w=>!stop.has(w)&&!isId(w)&&/[a-z]/.test(w)&&w.length>2));
const sharedContent=(a,b)=>{const left=informative(a),right=informative(b);return [...left].filter(w=>right.has(w)).length;};
function longestSharedRun(a,b){
 const x=words(a),y=words(b);let previous=new Array(y.length+1).fill(0),best=[];
 for(let i=1;i<=x.length;i++){const current=new Array(y.length+1).fill(0);for(let j=1;j<=y.length;j++)if(x[i-1]===y[j-1]){current[j]=previous[j-1]+1;if(current[j]>best.length)best=x.slice(i-current[j],i);}previous=current;}
 return best;
}
function applyExplicitIdentityCheck(raw,pair){
 const evidence=raw.identityEvidence;
 const result={...raw};
 const unclear=reason=>({...result,identity:'unclear',confidence:'low',explanation:`Identity remains unclear: ${reason}. Inspect more source context before deciding.`,identityCheck:{triggered:raw.identity!=='unclear',accepted:false,reason,kind:evidence?.kind||'none'}});
 if(raw.identity==='unclear')return {...result,identityCheck:{triggered:false,accepted:false,reason:'model_abstained',kind:evidence?.kind||'none'}};
 if(!evidence||!kinds.includes(evidence.kind)||evidence.kind==='none')return unclear('no qualifying identity evidence was supplied');
 if(!raw.downloadEvidence?.length||!raw.backupEvidence?.length)return unclear('supporting source quotations are missing');
 const d=evidence.downloadQuote,b=evidence.backupQuote;
 if(typeof d!=='string'||typeof b!=='string'||!d.trim()||!b.trim()||!pair.download.includes(d)||!pair.backup.includes(b)||!hasBodyEvidence(pair.download,[d])||!hasBodyEvidence(pair.backup,[b]))return unclear('identity quotes are missing, ungrounded or heading-only');
 if(!Array.isArray(evidence.anchors)||evidence.anchors.some(a=>!a||typeof a.download!=='string'||typeof a.backup!=='string'||!a.download.trim()||!a.backup.trim()||!d.includes(a.download)||!b.includes(a.backup)))return unclear('claimed anchors are not present in the quoted body text');
 const dt=describe(splitNote(pair.download).body),bt=describe(splitNote(pair.backup).body);
 if(raw.identity==='possible_match'){
  if(raw.relation!=='same')return unclear('a match was suggested without a matching task judgment');
  if(!dt.uncertain&&!bt.uncertain&&dt.task!==bt.task)return unclear('the independently recognized body tasks differ');
  if(evidence.kind==='shared_source_and_content'){
   const ids=sourceIds(d).filter(id=>sourceIds(b).some(other=>id.toLowerCase()===other.toLowerCase()));
   if(!ids.length||sharedContent(d,b)<2)return unclear('a shared source identifier and corroborating body content were not verified');
  }else if(evidence.kind==='shared_worked_example'){
   const withoutDates=text=>text.replace(/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/g,'');
   const numeric=evidence.anchors.filter(a=>a.download===a.backup&&/^\d+(?:\.\d+)?$/.test(a.download)&&tokenPresent(withoutDates(d),a.download)&&tokenPresent(withoutDates(b),a.backup));
   if(new Set(numeric.map(a=>a.download)).size<2||sharedContent(d,b)<2)return unclear('two shared numerical details and substantive example context were not verified');
  }else if(evidence.kind==='distinctive_shared_passage'){
   const run=longestSharedRun(d,b);
   if(run.length<18||informative(run.join(' ')).size<8)return unclear('a sufficiently distinctive shared body passage was not verified');
  }else return unclear('the evidence category cannot support a match');
 }else if(raw.identity==='different_note'){
  if(evidence.kind==='independent_sources'){
   const ids=sourceIds(d).flatMap(id=>sourceIds(b).filter(other=>id.toLowerCase()!==other.toLowerCase()).map(other=>({download:id,backup:other})));
   const explicit=/\b(?:independently\s+(?:authored|written)|separate\s+(?:project|study|source|workbook)|independent\s+(?:research|study|project|source))\b/i.test(d+' '+b);
   if(!ids.length||!explicit)return unclear('distinct source identifiers with explicit independent-source evidence were not verified');
  }else if(evidence.kind==='different_tasks'){
   if(dt.uncertain||bt.uncertain||dt.task===bt.task)return unclear('two unambiguous different tasks were not independently recognized');
  }else return unclear('the evidence category cannot support a rejection');
 }else return unclear('unsupported identity decision');
 return {...result,identityCheck:{triggered:false,accepted:true,reason:'explicit_identity_evidence_verified',kind:evidence.kind}};
}
module.exports={evidenceSchema,applyExplicitIdentityCheck};
