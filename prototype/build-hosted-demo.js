'use strict';
// Builds a credential-free static demo; the Windows application stays unchanged.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {summary, changes} = require('./local-files');
const {renderGuide} = require('./render-guide');
const target = path.resolve(process.argv[2] || path.join(__dirname, '../../sites/filerang-demo/dist'));
fs.mkdirSync(target, {recursive:true});
const texts = {
  duplicate: 'Calibration experiment\nProject: Atlas\nUse temperature scaling on the validation set.\nRecord calibration error before and after scaling.',
  revised: 'Decision threshold review\nProject: Beacon\nSet the decision threshold to 0.75.\nNew: check recall on the holdout set before approval.',
  previous: 'Decision threshold review\nProject: Beacon\nSet the decision threshold to 0.65.',
  unrelated: 'Weekend planning\nBook train tickets for Saturday.\nPack a rain jacket.'
};
const definitions = [
  ['d1','downloads','calibration.txt','duplicate'], ['d2','downloads','threshold-review.txt','revised'],
  ['d3','downloads','weekend.txt','unrelated'], ['b1','backups','calibration.txt','duplicate'],
  ['b2','backups','threshold-review.txt','previous'], ['b3','backups','archive/calibration.txt','duplicate']
];
const files = definitions.map(([id,role,relative,key]) => ({id,role,relative,name:relative.split('/').pop(),
  path:`Sample/${role === 'downloads' ? 'Downloads' : 'Backups'}/${relative}`,kind:id === 'b3' ? 'zip-entry' : 'file',
  ...(id === 'b3' ? {entryName:relative,path:'Sample/Backups/notes.zip'} : {}),text:texts[key],bytes:Buffer.byteLength(texts[key]),summary:summary(texts[key])}));
const comparisons = {};
for (const download of files.filter(f=>f.role==='downloads')) for (const backup of files.filter(f=>f.role==='backups')) {
  const identical = download.text === backup.text;
  comparisons[`${download.id}:${backup.id}`] = {download,backup,identical,changes:changes(download.text,backup.text),deletionReady:identical,
    deletionReason:identical ? 'Sample copies are identical. You can try the simulated cleanup after confirmation.' : 'These sample copies differ. Keep the download and review the changes.'};
}
fs.writeFileSync(path.join(target,'demo-data.json'), JSON.stringify({files,comparisons}));
for (const file of ['lookup-ui.css','webapp.css','icon.svg']) fs.copyFileSync(path.join(__dirname,file),path.join(target,file));
let html = fs.readFileSync(path.join(__dirname,'webapp.html'),'utf8')
  .replace('<script src="/webapp.js" defer>', '<script src="/hosted-demo.js" defer></script><script src="/webapp.js" defer>')
  .replace('<link rel="manifest" href="/manifest.webmanifest">','')
  .replace('FileRang · local webapp','FileRang · Demo v1.0')
  .replace('FileRang · Downloads review','FileRang · Demo v1.0')
  .replace('<a href="/demo">Try saved examples</a>','<a href="/guide.html">User guide</a><button id="reset-demo">Reset sample files</button>')
  .replace('<main>','<main><section class="confirmation"><strong>Sample files · simulated cleanup</strong><p>Compare sample Downloads with folder and ZIP backups. Cleanup is simulated; no personal files are accessed. Gemini is disabled.</p></section>')
  .replace('Choose the folders FileRang may read. Browse opens the Windows folder picker; or paste a full folder path from File Explorer and explicitly connect it. Nothing is sent to Gemini when choosing or scanning folders.','Sample folders are connected automatically. Browse and connect buttons load these sample folders. Try Delete Downloads to compare notes.')
  .replaceAll('Move download to Recycle Bin','Simulate moving download to Recycle Bin')
  .replace('Move this downloaded file to the Windows Recycle Bin now. Keep its backup copies.','Simulate removing this sample download from the demo. Keep its sample backups.')
  .replace('Restore a recycled file through Windows Recycle Bin. Delayed deletion, merging and backup updates are not available in this version.','Use Reset sample files to restore the demo. Real Windows Recycle Bin access is available only in the local application.')
  .replace('Folders are remembered only for this server session.', 'Sample selections last until this page is reloaded.')
  .replace('placeholder="C:\\Users\\your-name\\Downloads"','placeholder="Sample/Downloads"')
  .replace('placeholder="D:\\Backups"','placeholder="Sample/Backups"');
fs.writeFileSync(path.join(target,'index.html'),html);
const js = fs.readFileSync(path.join(__dirname,'webapp.js'),'utf8')
  .replace('Choose Downloads and backup folders to begin.','Sample folders ready. Choose Delete Downloads to try a review.')
  .replace('Gemini is disabled. Start with npm run start:live to load encrypted settings. Local summaries and comparison still work.','Gemini is disabled in this hosted demo. Sample summaries and comparison work without API calls.')
  .replace("if ('serviceWorker' in navigator)","if (false && 'serviceWorker' in navigator)");
fs.writeFileSync(path.join(target,'webapp.js'),js);
fs.copyFileSync(path.join(__dirname,'hosted-demo.js'),path.join(target,'hosted-demo.js'));
fs.writeFileSync(path.join(target,'release.json'), JSON.stringify({application:'FileRang',version:'1.0.0',edition:'sample-demo',realFileAccess:false,realCleanup:false,geminiEnabled:false,sourceCommit:process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || null}));
fs.copyFileSync(path.join(__dirname,'docs/USER-GUIDE.md'),path.join(target,'USER-GUIDE.md'));
fs.writeFileSync(path.join(target,'guide.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FileRang user guide</title><link rel="stylesheet" href="/lookup-ui.css"><main class="guide-content"><a href="/">Return to FileRang</a><p><a href="/USER-GUIDE.md" download>Download the Markdown guide</a></p>${renderGuide(fs.readFileSync(path.join(__dirname,'docs/USER-GUIDE.md'),'utf8'))}</main></html>`);
// Changed assets receive fresh browser cache keys on each deployment.
for (const page of ['index.html','guide.html']) {
  const file = path.join(target,page);
  fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace(/(src|href)="\/(lookup-ui\.css|webapp\.css|hosted-demo\.js|webapp\.js)"/g, (_,attribute,asset) => {
    const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(target,asset))).digest('hex').slice(0,12);
    return `${attribute}="/${asset}?v=${hash}"`;
  }));
}
console.log(`Hosted demo built: ${target}`);
