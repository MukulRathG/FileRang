'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os');
const {createWorkspace, crc32, zipEntries, unzip, changes} = require('./local-files');
function archive(name, text) {
  const data = Buffer.from(text), fileName = Buffer.from(name), local = Buffer.alloc(30), central = Buffer.alloc(46), end = Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50); local.writeUInt32LE(crc32(data),14); local.writeUInt32LE(data.length,18); local.writeUInt32LE(data.length,22); local.writeUInt16LE(fileName.length,26);
  central.writeUInt32LE(0x02014b50); central.writeUInt32LE(crc32(data),16); central.writeUInt32LE(data.length,20); central.writeUInt32LE(data.length,24); central.writeUInt16LE(fileName.length,28);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1,8); end.writeUInt16LE(1,10); end.writeUInt32LE(central.length + fileName.length,12); end.writeUInt32LE(local.length + fileName.length + data.length,16);
  return Buffer.concat([local,fileName,data,central,fileName,end]);
}
async function fixture(t, backupText = 'Heading\nUseful source passage.') {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'filerang-test-'));
  t.after(async () => {const target = path.resolve(root); if (path.dirname(target) !== path.resolve(os.tmpdir()) || !path.basename(target).startsWith('filerang-test-')) throw Error('Unsafe test cleanup path'); await fs.rm(target, {recursive:true, force:true});});
  const downloads = path.join(root,'Downloads'), backups = path.join(root,'Backups');
  await fs.mkdir(downloads); await fs.mkdir(backups);
  const text = 'Heading\nUseful source passage.';
  await fs.writeFile(path.join(downloads,'note.txt'),text); await fs.writeFile(path.join(downloads,'photo.png'),'not a note');
  await fs.writeFile(path.join(backups,'note.txt'),backupText);
  const recycled = [];
  const workspace = createWorkspace({pickFolder: role => role === 'downloads' ? downloads : backups, recycleFile: async (file, hash) => {recycled.push({file,hash}); await fs.unlink(file);}});
  await workspace.pick('downloads'); const inventory = await workspace.pick('backups');
  const download = inventory.files.find(f => f.role === 'downloads' && f.name === 'note.txt');
  const backup = inventory.files.find(f => f.role === 'backups' && f.name === 'note.txt');
  return {workspace, root, downloads, backups, text, recycled, download, backup};
}
test('real folder inventory exposes locations and non-text files, summaries and complete comparison', async t => {
  const f = await fixture(t, 'Heading\nDifferent passage.');
  assert.ok(f.workspace.view().files.some(r => r.name === 'photo.png'));
  const info = await f.workspace.inspect(f.download.id); assert.match(info.summary.excerpt,/Useful/);
  const pair = await f.workspace.compare(f.download.id,f.backup.id);
  assert.equal(pair.download.path,await fs.realpath(path.join(f.downloads,'note.txt'))); assert.equal(pair.changes.length,2);
  assert.equal(pair.deletionReady,false);
  await assert.rejects(f.workspace.recycle({ticket:pair.ticket,confirm:true}), /differ|changed/);
  assert.equal(f.recycled.length,0);
});
test('all twelve added middle lines appear in the review', () => {
  const original = Array.from({length:2000}, (_, i) => `Line ${i}`), added = Array.from({length:12}, (_,i) => `Important middle detail ${i}`);
  const rows = changes([...original.slice(0,1000),...added,...original.slice(1000)].join('\n'), original.join('\n'));
  assert.deepEqual(rows.map(r=>r.text),added); assert.equal(rows[0].line,1001);
});
test('recycling needs a separate confirmation and fresh unchanged byte-identical backups', async t => {
  const f = await fixture(t), pair = await f.workspace.compare(f.download.id,f.backup.id);
  await assert.rejects(f.workspace.recycle({ticket:pair.ticket,confirm:false}),/approve/);
  const done = await f.workspace.recycle({ticket:pair.ticket,confirm:true});
  assert.equal(f.recycled.length,1); assert.match(done.message,/Recycle Bin/);
  assert.equal(await fs.readFile(path.join(f.backups,'note.txt'),'utf8'),f.text);
  await assert.rejects(f.workspace.recycle({ticket:pair.ticket,confirm:true}),/approve/);
});
test('a changed download invalidates a previously reviewed deletion', async t => {
  const f = await fixture(t), pair = await f.workspace.compare(f.download.id,f.backup.id);
  await fs.writeFile(path.join(f.downloads,'note.txt'),f.text+' new detail');
  await assert.rejects(f.workspace.recycle({ticket:pair.ticket,confirm:true}),/changed/); assert.equal(f.recycled.length,0);
});
test('a newly added differing ZIP copy blocks recycling; ZIP paths are visible', async t => {
  const f = await fixture(t), pair = await f.workspace.compare(f.download.id,f.backup.id);
  await fs.writeFile(path.join(f.backups,'topic.zip'),archive('Module/note.txt','Heading\nDifferent useful content.'));
  await assert.rejects(f.workspace.recycle({ticket:pair.ticket,confirm:true}),/backup copy differs/);
  const entry = f.workspace.view().files.find(r=>r.kind==='zip-entry');
  assert.equal(entry.entryName,'Module/note.txt'); assert.equal(f.recycled.length,0);
  const next = await f.workspace.compare(f.workspace.view().files.find(r=>r.role==='downloads'&&r.name==='note.txt').id,entry.id);
  assert.match(next.backup.text,/Different useful/);
});
test('damaged archives disable recycling and invented file IDs cannot access arbitrary paths', async t => {
  const f = await fixture(t);
  await fs.writeFile(path.join(f.backups,'broken.zip'),'not a zip');
  const data = await f.workspace.refresh(); assert.ok(data.warnings.length);
  const a = data.files.find(r=>r.role==='downloads'&&r.name==='note.txt'),b = data.files.find(r=>r.role==='backups'&&r.name==='note.txt');
  const pair = await f.workspace.compare(a.id,b.id); assert.equal(pair.deletionReady,false);
  await assert.rejects(f.workspace.inspect('../.secrets/gemini.env.dpapi'),/Select a readable/);
  await assert.rejects(f.workspace.recycle({ticket:pair.ticket,confirm:true}),/Incomplete/);
});
test('overlapping folder selections are rejected; cancelling picker preserves the workspace', async t => {
  const f = await fixture(t); let choice = f.downloads;
  const workspace = createWorkspace({pickFolder:()=>choice});
  await workspace.pick('downloads'); await assert.rejects(workspace.pick('backups'),/non-overlapping/);
  choice = null; const after = await workspace.pick('backups'); assert.equal(after.roots.downloads.path,await fs.realpath(f.downloads)); assert.equal(after.roots.backups,undefined);
});
test('unsafe archive paths and corrupted entry bytes are rejected without extraction', () => {
  assert.throws(()=>zipEntries(archive('../note.txt','text')),/Unsafe/);
  const zip = archive('note.txt','hello'); const entry = zipEntries(zip)[0]; zip[entry.dataOffset] ^= 1;
  assert.throws(()=>unzip(zip,entry),/integrity/);
});
test('line-ending-only differences stay in Downloads despite identical rendered lines', async t => {
  const f = await fixture(t,'Heading\r\nUseful source passage.');
  const pair = await f.workspace.compare(f.download.id,f.backup.id);
  assert.equal(pair.changes.length,0); assert.equal(pair.identical,false); assert.equal(pair.deletionReady,false);
});
test('explicit path access validates folder scopes and does not invoke the native picker', async t => {
  const f = await fixture(t); let picks=0;
  const workspace = createWorkspace({pickFolder:async()=>{picks++;return null;}});
  await assert.rejects(workspace.pick('downloads','relative/folder'),/absolute/);
  const inventory = await workspace.pick('downloads',f.downloads);
  assert.equal(inventory.roots.downloads.path,await fs.realpath(f.downloads)); assert.equal(picks,0);
  await assert.rejects(workspace.pick('backups',path.join(f.downloads,'..nested')), /ENOENT|non-overlapping/);
});
test('a pending native picker can be cancelled and releases the operation lock', async () => {
  const workspace = createWorkspace({pickFolder:(_role,signal)=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('Cancelled')),{once:true}))});
  const pending = workspace.pick('downloads');
  assert.equal(workspace.cancelPicker().cancelled,true);
  await assert.rejects(pending,/Cancelled/); assert.equal((await workspace.refresh()).files.length,0);
});
test('disconnecting folders revokes file IDs and outstanding cleanup decisions', async t => {
  const f = await fixture(t), pair = await f.workspace.compare(f.download.id,f.backup.id);
  const empty = f.workspace.disconnect(); assert.equal(empty.files.length,0); assert.equal(Object.keys(empty.roots).length,0);
  await assert.rejects(f.workspace.inspect(f.download.id),/Select a readable/);
  await assert.rejects(f.workspace.recycle({ticket:pair.ticket,confirm:true}),/approve/);
});
module.exports = {archive};
