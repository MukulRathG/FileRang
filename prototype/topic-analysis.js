/* Dependency-free, deliberately limited text baseline. No filenames, IDs or answer keys. */
(function (root) {
  'use strict';
  const tasks = [
    { id: 'calibration', domain: 'evaluation', subject: 'Checking probability reliability against observed outcomes', signals: [
      /\b(?:calibrat\w*|probabilit\w*\s+reliab\w*|score\s+reliab\w*)\b/i,
      /\b(?:overconfident|underconfident|overstate\w*|understate\w*)\b/i,
      /\b(?:observed\s+(?:positive\s+)?(?:fraction|frequency|rate)|positive\s+(?:fraction|rate)|reliability\s+(?:diagram|curve))\b/i
    ] },
    { id: 'threshold', domain: 'evaluation', subject: 'Choosing a decision cutoff for positive predictions', signals: [
      /\b(?:choose|choos\w*|select\w*|adjust\w*|lower\w*|rais\w*|try|tun\w*)\b.{0,65}\b(?:threshold\w*|cutoff\w*|cut-off\w*)\b/i,
      /\b(?:false\s+(?:alerts|positives)|missed\s+(?:positive\s+)?cases|missed\s+positives|precision|recall)\b/i,
      /\b(?:threshold\w*|cutoff\w*|cut-off\w*)\b.{0,80}\b(?:cost\w*|trade.?off|precision|recall|false\s+alerts|missed)\b/i
    ] },
    { id: 'ranking', domain: 'evaluation', subject: 'Checking the ranking of positive and negative examples', signals: [
      /\b(?:roc\s+auc|discrimination|ranking\s+quality)\b/i,
      /\b(?:positives?\s+(?:outrank|rank\w*\s+(?:above|higher\s+than))\s+negatives?|positive\s+examples?\s+receive\s+higher|score\s+ordering)\b/i,
      /\b(?:rank\w*|order\w*)\b.{0,55}\b(?:positive|negative|scores?)\b/i
    ] },
    { id: 'training', domain: 'training', subject: 'Adjusting learning rate to stabilize training loss', signals: [
      /\blearning\s+rate\b/i, /\bloss\b.{0,55}\b(?:oscillat\w*|unstable|stabil\w*|jump\w*)\b/i,
      /\b(?:reduce|lower|smaller|adjust\w*)\b.{0,40}\blearning\s+rate\b/i
    ] },
    { id: 'serving', domain: 'serving', subject: 'Serving predictions and monitoring endpoint performance', signals: [
      /\b(?:endpoint|deploy\w*)\b/i, /\b(?:latency|service\s+availability)\b/i,
      /\b(?:request\s+errors|failed\s+requests|serving\s+capacity)\b/i
    ] }
  ];
  function segments(text) {
    return String(text || '').slice(0, 200000).split(/\n+|[.!?](?=\s|$)/)
      .map(s => s.trim()).filter(Boolean).map(quote => ({ quote,
        positive: quote.replace(/\b(?:rather than|instead of|not about|not measuring|does not|do not|is not)\b.*$/i, '').trim()
      }));
  }
  function describe(text) {
    const pieces = segments(text);
    const matches = tasks.map(task => {
      const hits = task.signals.map(re => pieces.find(p => re.test(p.positive))).filter(Boolean);
      return { task, score: hits.length, evidence: [...new Set(hits.map(h => h.quote))].sort((a, b) => b.length - a.length).slice(0, 2) };
    }).filter(m => m.score >= 2);
    // Multiple recognized tasks are deliberately not reduced to the highest keyword count.
    if (matches.length !== 1) return { task: null, domain: null, subject: matches.length ? 'Several tasks found; inspect the sections' : 'Task not established from the available text', evidence: matches.flatMap(m => m.evidence).slice(0, 2), uncertain: true };
    const match = matches[0];
    return { task: match.task.id, domain: match.task.domain, subject: match.task.subject, evidence: match.evidence, uncertain: false };
  }
  function analyze(downloadText, backupText) {
    const download = describe(downloadText), backup = describe(backupText);
    const quotes = (name, d) => d.evidence.length ? `${name} evidence: “${d.evidence[0]}”.` : `${name}: no sufficient task evidence found.`;
    let status, relation;
    if (download.uncertain || backup.uncertain) { status = 'Topic unclear'; relation = 'unclear'; }
    else if (download.task === backup.task) { status = 'Same topic · possible version'; relation = 'same'; }
    else if (download.domain === backup.domain) { status = 'Related topic · different task'; relation = 'related'; }
    else { status = 'Different topic'; relation = 'different'; }
    const conclusion = relation === 'same' ? 'The detected task matches; this does not prove the notes correspond. Verify the explanation.' : relation === 'unclear' ? 'The baseline cannot establish one task for both notes. Inspect more content; no match is assumed.' : 'The detected tasks differ. Shared headings or vocabulary alone do not establish a version relationship.';
    return { status, relation, subject: backup.subject, downloadSubject: download.subject,
      reason: `${quotes('Download', download)} ${quotes('Backup', backup)} ${conclusion}`,
      download, backup, method: 'local-task-phrases-v1' };
  }
  const api = Object.freeze({ analyze, describe });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FileRangTopicAnalyzer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
