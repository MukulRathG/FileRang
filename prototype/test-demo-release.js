'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');

test('standalone demo build ships its complete asset graph and only the sample runtime', t => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'filerang-release-'));
  t.after(() => fs.rmSync(output, {recursive:true, force:true}));
  execFileSync(process.execPath, [path.join(__dirname,'build-hosted-demo.js'),output]);
  const release = JSON.parse(fs.readFileSync(path.join(output,'release.json'),'utf8'));
  assert.deepEqual(release, {application:'FileRang',version:'1.0.0',edition:'sample-demo',realFileAccess:false,realCleanup:false,geminiEnabled:false,sourceCommit:process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || null});
  const files = fs.readdirSync(output).sort();
  assert.deepEqual(files, ['USER-GUIDE.md','demo-data.json','guide.html','hosted-demo.js','icon.svg','index.html','lookup-ui.css','release.json','webapp.css','webapp.js'].sort());
  for (const page of ['index.html','guide.html']) {
    const html = fs.readFileSync(path.join(output,page),'utf8');
    for (const match of html.matchAll(/(?:src|href)="\/([^"?#]+)(?:\?[^"#]*)?"/g)) assert(files.includes(match[1]), 'missing asset: ' + match[1]);
  }
  const html = fs.readFileSync(path.join(output,'index.html'),'utf8');
  assert.match(html, /Demo v1\.0/);
  assert.match(html, /Sample files · simulated cleanup/);
  assert(html.indexOf('/hosted-demo.js') < html.indexOf('/webapp.js'));
  assert(!html.includes('manifest.webmanifest'));
  const adapter = fs.readFileSync(path.join(output,'hosted-demo.js'),'utf8');
  assert.match(adapter, /liveEnabled:false/);
  assert.match(adapter, /No real files were changed/);
  const ui = fs.readFileSync(path.join(output,'webapp.js'),'utf8');
  assert.match(ui, /false && 'serviceWorker'/);
});
