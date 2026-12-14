'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const {spawn} = require('node:child_process');
const {describe} = require('./topic-analysis');
const MAX_NOTE = 12 * 1024 * 1024, MAX_ZIP = 64 * 1024 * 1024, MAX_FILES = 10000;
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0); }
  return (crc ^ 0xffffffff) >>> 0;
}
function zipEntries(bytes) {
  if (bytes.length > MAX_ZIP) throw new Error('ZIP exceeds the 64 MB prototype limit.');
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (bytes.readUInt32LE(i) === 0x06054b50 && i + 22 + bytes.readUInt16LE(i + 20) === bytes.length) { end = i; break; }
  }
  if (end < 0 || bytes.readUInt16LE(end + 4) || bytes.readUInt16LE(end + 6)) throw new Error('Unsupported or damaged ZIP.');
  const count = bytes.readUInt16LE(end + 10), size = bytes.readUInt32LE(end + 12), start = bytes.readUInt32LE(end + 16);
  if (count === 65535 || count > MAX_FILES || start + size > end) throw new Error('Unsupported or oversized ZIP directory.');
  const entries = []; let offset = start;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > start + size || bytes.readUInt32LE(offset) !== 0x02014b50) throw new Error('Damaged ZIP directory.');
    const nameLength = bytes.readUInt16LE(offset + 28), extra = bytes.readUInt16LE(offset + 30), comment = bytes.readUInt16LE(offset + 32);
    const next = offset + 46 + nameLength + extra + comment;
    if (next > start + size) throw new Error('Damaged ZIP entry.');
    const name = bytes.subarray(offset + 46, offset + 46 + nameLength).toString('utf8').replaceAll('\\', '/');
    if (/\.txt$/i.test(name)) {
      if (name.startsWith('/') || name.split('/').some(p => p === '..' || p === '.' || !p) || /[:\0]/.test(name)) throw new Error('Unsafe ZIP entry path.');
      const flags = bytes.readUInt16LE(offset + 8), method = bytes.readUInt16LE(offset + 10), compressed = bytes.readUInt32LE(offset + 20), length = bytes.readUInt32LE(offset + 24);
      const local = bytes.readUInt32LE(offset + 42);
      if ((flags & 1) || ![0, 8].includes(method) || length > MAX_NOTE || local + 30 > start || bytes.readUInt32LE(local) !== 0x04034b50) throw new Error('Encrypted, oversized or unsupported ZIP note.');
      const dataOffset = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
      if (dataOffset + compressed > start) throw new Error('Damaged ZIP note.');
      entries.push({name, method, compressed, length, dataOffset, crc: bytes.readUInt32LE(offset + 16)});
    }
    offset = next;
  }
  if (new Set(entries.map(e => e.name)).size !== entries.length) throw new Error('Duplicate ZIP note paths.');
  return entries;
}
function unzip(bytes, entry) {
  const compressed = bytes.subarray(entry.dataOffset, entry.dataOffset + entry.compressed);
  const data = entry.method === 0 ? compressed : zlib.inflateRawSync(compressed, {maxOutputLength: MAX_NOTE});
  if (data.length !== entry.length || crc32(data) !== entry.crc) throw new Error('ZIP note failed integrity checks.');
  return data;
}
function decode(bytes) {
  let text;
  if (bytes[0] === 0xff && bytes[1] === 0xfe) text = new TextDecoder('utf-16le', {fatal: true}).decode(bytes);
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) text = new TextDecoder('utf-16be', {fatal: true}).decode(bytes);
  else text = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
  if (text.includes('\0')) throw new Error('Unsupported text encoding.');
  return text;
}
function summary(text) {
  const lines = text.split(/\r?\n/).filter(s => s.trim());
  return {task: describe(text).subject, excerpt: lines.slice(0, 4).join('\n').slice(0, 650), lines: text.split(/\r?\n/).length, characters: text.length};
}
function changes(download, backup) {
  const left = download.replaceAll('\r\n', '\n').split('\n'), right = backup.replaceAll('\r\n', '\n').split('\n');
  if (left.length > 100000 || right.length > 100000) throw new Error('This review supports up to 100,000 lines per note. Keep the download and use an external diff tool for this file.');
  // Ordered line matching with a bounded look-ahead; every unmatched line is retained.
  const rows = []; let a = 0, b = 0;
  while (a < left.length || b < right.length) {
    if (a < left.length && b < right.length && left[a] === right[b]) { a++; b++; continue; }
    let nextA = -1, nextB = -1;
    if (b < right.length) {for (let i = a + 1; i < Math.min(left.length, a + 101); i++) if (left[i] === right[b]) {nextA = i; break;}}
    if (a < left.length) {for (let i = b + 1; i < Math.min(right.length, b + 101); i++) if (right[i] === left[a]) {nextB = i; break;}}
    if (nextA >= 0 && nextA - a <= 100 && (nextB < 0 || nextA - a <= nextB - b)) {
      while (a < nextA) rows.push({side: 'download', line: a + 1, text: left[a++]});
    } else if (nextB >= 0 && nextB - b <= 100) {
      while (b < nextB) rows.push({side: 'backup', line: b + 1, text: right[b++]});
    } else {
      if (a < left.length) rows.push({side: 'download', line: a + 1, text: left[a++]});
      if (b < right.length) rows.push({side: 'backup', line: b + 1, text: right[b++]});
    }
  }
  return rows;
}
function windowsScript(script, input = '', signal) {
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-STA', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], {windowsHide: true, stdio: ['pipe', 'pipe', 'pipe']});
    const cancel = () => child.kill();
    signal?.addEventListener('abort', cancel, {once:true});
    const timer = setTimeout(cancel, 120000);
    const output = []; let size = 0;
    child.stdout.on('data', chunk => { size += chunk.length; if (size > 32768) child.kill(); else output.push(chunk); });
    child.stderr.resume(); child.on('error', () => reject(new Error('Windows folder access is unavailable.')));
    child.on('close', code => {clearTimeout(timer); signal?.removeEventListener('abort',cancel); code === 0 ? resolve(Buffer.concat(output).toString('utf8').trim()) : reject(new Error('Windows operation was cancelled, timed out or failed.'));});
    child.stdin.on('error', () => {}); child.stdin.end(input);
  });
}
async function pickFolder(role, signal) {
  if (process.platform !== 'win32') throw new Error('The local folder picker currently requires Windows.');
  const output = await windowsScript(`Add-Type -AssemblyName System.Windows.Forms
$dialog = New-Object System.Windows.Forms.FolderBrowserDialog
$dialog.Description = 'FileRang: select ${role === 'downloads' ? 'Downloads' : 'your backup root'} (read access for review)'
$dialog.ShowNewFolderButton = $false
$owner = New-Object System.Windows.Forms.Form
$owner.Text = 'FileRang folder access'
$owner.TopMost = $true
$owner.ShowInTaskbar = $false
$owner.Opacity = 0
$owner.Show()
$owner.Activate()
try { if ($dialog.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Write([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($dialog.SelectedPath))) } }
finally { $dialog.Dispose(); $owner.Close(); $owner.Dispose() }`, '', signal);
  return output ? Buffer.from(output, 'base64').toString('utf8') : null;
}
async function recycleFile(file, expectedHash) {
  if (process.platform !== 'win32') throw new Error('Recycle Bin is available only on Windows.');
  await windowsScript(`$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName Microsoft.VisualBasic
$request = [Console]::In.ReadToEnd() | ConvertFrom-Json
if ([IO.Path]::GetPathRoot($request.path) -notmatch '^[A-Za-z]:') { throw 'Recycle Bin requires a local Windows drive' }
$drive = New-Object IO.DriveInfo([IO.Path]::GetPathRoot($request.path))
if ($drive.DriveType -ne [IO.DriveType]::Fixed) { throw 'Recycle Bin requires a fixed local drive' }
if ((Get-FileHash -LiteralPath $request.path -Algorithm SHA256).Hash.ToLowerInvariant() -ne $request.hash) { throw 'File changed' }
[Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($request.path,[Microsoft.VisualBasic.FileIO.UIOption]::OnlyErrorDialogs,[Microsoft.VisualBasic.FileIO.RecycleOption]::SendToRecycleBin,[Microsoft.VisualBasic.FileIO.UICancelOption]::ThrowException)`, JSON.stringify({path: file, hash: expectedHash}));
}
function createWorkspace(options = {}) {
  const roots = {}, records = new Map(), tickets = new Map(); let busy = false, generation = 0, pickerController;
  const warnings = [];
  async function safeFile(record, limit) {
    const root = roots[record.role]; if (!root) throw new Error('Folder access expired. Select it again.');
    if ((await fs.lstat(root.path)).isSymbolicLink() || await fs.realpath(root.path) !== root.path) throw new Error('Selected folder changed. Choose it again.');
    const relative = path.relative(root.path, record.path);
    if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) throw new Error('File is outside the selected folder.');
    let current = root.path;
    for (const part of relative.split(path.sep)) {
      current = path.join(current, part);
      if ((await fs.lstat(current)).isSymbolicLink()) throw new Error('Links and junctions are not followed.');
    }
    const handle = await fs.open(record.path, 'r');
    try {
      const stat = await handle.stat();
      if (!stat.isFile() || stat.size > limit) throw new Error('File is too large for this prototype.');
      const bytes = await handle.readFile(); if (bytes.length > limit) throw new Error('File changed size.');
      return bytes;
    } finally { await handle.close(); }
  }
  async function scan() {
    records.clear(); tickets.clear(); warnings.length = 0; generation++;
    let visited = 0;
    async function walk(role, dir, relative = '', depth = 0) {
      if (depth > 30) {warnings.push('Folder depth limit reached.'); return;}
      let entries; try {entries = await fs.readdir(dir, {withFileTypes: true});} catch {warnings.push(`Cannot read ${dir}`); return;}
      for (const entry of entries) {
        if (++visited > MAX_FILES || records.size >= MAX_FILES) { if (!warnings.includes('10,000 entry scan limit reached.')) warnings.push('10,000 entry scan limit reached.'); return; }
        const file = path.join(dir, entry.name), rel = path.join(relative, entry.name);
        if (entry.isSymbolicLink()) {warnings.push(`Skipped link: ${file}`); continue;}
        if (entry.isDirectory()) { if (!['.git', '.secrets', 'node_modules'].includes(entry.name)) await walk(role, file, rel, depth + 1); continue; }
        if (!entry.isFile()) continue;
        const isZip = role === 'backups' && /\.zip$/i.test(entry.name);
        const record = {id: crypto.randomUUID(), role, path: file, relative: rel, name: entry.name, kind: isZip ? 'zip' : 'file'};
        records.set(record.id, record);
        try {
          const stat = await fs.stat(file); record.bytes = stat.size; record.modified = stat.mtime.toISOString();
          if (isZip) {
            const bytes = await safeFile(record, MAX_ZIP);
            const entries = zipEntries(bytes);
            for (const zipEntry of entries) {
              if (records.size >= MAX_FILES) {warnings.push('File inventory limit reached.'); break;}
              const child = {...record, id: crypto.randomUUID(), kind: 'zip-entry', relative: `${rel} → ${zipEntry.name}`, name: zipEntry.name.split('/').pop(), bytes: zipEntry.length, entryName: zipEntry.name};
              records.set(child.id, child);
            }
          }
        } catch (error) { record.error = error.message; warnings.push(`Unavailable: ${file}`); }
      }
    }
    for (const [role, root] of Object.entries(roots)) await walk(role, root.path);
    return view();
  }
  function view() {return {generation, roots, files: [...records.values()], warnings, limits: {noteBytes: MAX_NOTE, zipBytes: MAX_ZIP, entries: MAX_FILES}};}
  async function read(id, role) {
    const record = records.get(id);
    if (!record || record.role !== role || !/\.txt$/i.test(record.name) || record.kind === 'zip') throw new Error('Select a readable .txt note from the current inventory.');
    const bytes = await safeFile(record, record.kind === 'zip-entry' ? MAX_ZIP : MAX_NOTE);
    const content = record.kind === 'zip-entry' ? unzip(bytes, zipEntries(bytes).find(e => e.name === record.entryName) || {}) : bytes;
    return {record, text: decode(content), hash: hash(content)};
  }
  async function compare(downloadId, backupId) {
    const version = generation;
    const download = await read(downloadId, 'downloads'), backup = await read(backupId, 'backups');
    if (version !== generation) throw new Error('Folders changed. Refresh and compare again.');
    const diff = changes(download.text, backup.text);
    const ticket = crypto.randomUUID();
    tickets.set(ticket, {downloadId, backupId, downloadHash: download.hash, backupHash: backup.hash, generation});
    return {ticket, generation, download: {...download.record, text: download.text, summary: summary(download.text)}, backup: {...backup.record, text: backup.text, summary: summary(backup.text)}, identical: download.hash === backup.hash, changes: diff,
      deletionReady: download.hash === backup.hash && warnings.length === 0,
      deletionReason: download.hash !== backup.hash ? 'Keep the download: content differs. Review all changes; merging and backup updates are a later step.' : warnings.length ? 'Keep the download: some backup locations could not be checked.' : 'Identical selected backup. Before recycling, all same-name backup copies will be rechecked.'};
  }
  return {
    view,
    async pick(role, folderPath) {
      if (!['downloads', 'backups'].includes(role)) throw new Error('Unknown folder role.');
      if (busy) throw new Error('Another folder operation is running.'); busy = true;
      try {
        if (folderPath !== undefined && (typeof folderPath !== 'string' || !path.isAbsolute(folderPath) || folderPath.length > 1000)) throw new Error('Enter an absolute folder path.');
        pickerController = new AbortController();
        const selected = folderPath === undefined ? await (options.pickFolder || pickFolder)(role,pickerController.signal) : folderPath;
        if (!selected) return view();
        const resolved = await fs.realpath(selected); const stat = await fs.lstat(selected);
        if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Choose a regular folder.');
        const other = roots[role === 'downloads' ? 'backups' : 'downloads'];
        if (other) {
          const one = path.relative(resolved, other.path), two = path.relative(other.path, resolved);
          const inside = relative => !relative || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep));
          if (inside(one) || inside(two)) throw new Error('Downloads and backups must be separate, non-overlapping folders.');
        }
        roots[role] = {name: path.basename(resolved), path: resolved}; return await scan();
      } finally {busy = false; pickerController = null;}
    },
    cancelPicker() {pickerController?.abort(); return {cancelled:true};},
    disconnect() {if (busy) throw new Error('Finish or cancel the current folder operation first.'); for (const role of Object.keys(roots)) delete roots[role]; records.clear(); tickets.clear(); warnings.length=0; generation++; return view();},
    async refresh() {if (busy) throw new Error('Another folder operation is running.'); busy = true; try {return await scan();} finally {busy = false;}},
    async inspect(id) {if (busy) throw new Error('Another folder operation is running.'); const value = await read(id, 'downloads'); return {file: value.record, summary: summary(value.text)};},
    async compare(downloadId, backupId) {if (busy) throw new Error('Another folder operation is running.'); return compare(downloadId, backupId);},
    async recycle(input) {
      if (busy) throw new Error('Another folder operation is running.'); busy = true;
      try {
        const ticket = tickets.get(input.ticket);
        if (!ticket || ticket.generation !== generation || input.confirm !== true) throw new Error('Review and separately approve the current comparison first.');
        tickets.delete(input.ticket);
        if (warnings.length) throw new Error('Incomplete scan. Keep the download.');
        const oldDownload = records.get(ticket.downloadId), oldBackup = records.get(ticket.backupId);
        // Rescan before destructive action so newly added archives and copies are included.
        await scan();
        if (warnings.length) throw new Error('Incomplete fresh scan. Keep the download.');
        const findAgain = old => [...records.values()].find(r => old && r.role === old.role && r.path === old.path && r.entryName === old.entryName && r.kind === old.kind);
        const currentDownload = findAgain(oldDownload), currentBackup = findAgain(oldBackup);
        if (!currentDownload || !currentBackup) throw new Error('A reviewed file moved or disappeared. Compare again.');
        const download = await read(currentDownload.id, 'downloads'), backup = await read(currentBackup.id, 'backups');
        if (download.hash !== ticket.downloadHash || backup.hash !== ticket.backupHash || download.hash !== backup.hash) throw new Error('Files differ or changed since review. Keep the download and compare again.');
        const copies = [...records.values()].filter(r => r.role === 'backups' && r.name.toLowerCase() === download.record.name.toLowerCase() && r.kind !== 'zip');
        if (!copies.some(r => r.id === backup.record.id)) copies.push(backup.record);
        for (const copy of copies) if ((await read(copy.id, 'backups')).hash !== download.hash) throw new Error('A same-name backup copy differs. Keep the download.');
        await (options.recycleFile || recycleFile)(download.record.path, download.hash);
        const inventory = await scan(); return {message: 'Download moved to the Windows Recycle Bin.', inventory};
      } finally {busy = false;}
    }
  };
}
module.exports = {createWorkspace, zipEntries, unzip, crc32, changes, summary};
