export const MAX_NOTE=12*1024*1024, MAX_ZIP=64*1024*1024, MAX_FILES=10000;
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0); }
  return (crc ^ 0xffffffff) >>> 0;
}
function zipEntries(bytes) {
 const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length > MAX_ZIP) throw new Error('ZIP exceeds the 64 MB prototype limit.');
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50 && i + 22 + view.getUint16(i + 20, true) === bytes.length) { end = i; break; }
  }
  if (end < 0 || view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) throw new Error('Unsupported or damaged ZIP.');
  const count = view.getUint16(end + 10, true), size = view.getUint32(end + 12, true), start = view.getUint32(end + 16, true);
  if (view.getUint16(end + 8, true) !== count || count === 65535 || count > MAX_FILES || start + size !== end) throw new Error('Unsupported or oversized ZIP directory.');
  const entries = []; let offset = start;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > start + size || view.getUint32(offset, true) !== 0x02014b50) throw new Error('Damaged ZIP directory.');
    const nameLength = view.getUint16(offset + 28, true), extra = view.getUint16(offset + 30, true), comment = view.getUint16(offset + 32, true);
    const next = offset + 46 + nameLength + extra + comment;
    if (next > start + size) throw new Error('Damaged ZIP entry.');
    const name = new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(offset + 46, offset + 46 + nameLength)).replaceAll('\\', '/');
    if (/\.txt$/i.test(name)) {
      if (name.startsWith('/') || name.split('/').some(p => p === '..' || p === '.' || !p) || /[:\0]/.test(name)) throw new Error('Unsafe ZIP entry path.');
      const flags = view.getUint16(offset + 8, true), method = view.getUint16(offset + 10, true), compressed = view.getUint32(offset + 20, true), length = view.getUint32(offset + 24, true);
      const local = view.getUint32(offset + 42, true);
      if ((flags & 1) || ![0, 8].includes(method) || length > MAX_NOTE || local + 30 > start || view.getUint32(local, true) !== 0x04034b50) throw new Error('Encrypted, oversized or unsupported ZIP note.');
      if (view.getUint16(local + 6, true) !== flags || view.getUint16(local + 8, true) !== method) throw new Error('ZIP local header mismatch.');
      const localNameLength = view.getUint16(local + 26, true);
      if (new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(local + 30, local + 30 + localNameLength)).replaceAll('\\', '/') !== name) throw new Error('ZIP local path mismatch.');
      const dataOffset = local + 30 + localNameLength + view.getUint16(local + 28, true);
      if (dataOffset + compressed > start) throw new Error('Damaged ZIP note.');
      entries.push({name, method, compressed, length, dataOffset, crc: view.getUint32(offset + 16, true)});
    }
    offset = next;
  }
  if (offset !== start + size) throw new Error('ZIP directory size mismatch.');
  if (new Set(entries.map(e => e.name)).size !== entries.length) throw new Error('Duplicate ZIP note paths.');
  return entries;
}
function decode(bytes) {
  let text;
  if (bytes[0] === 0xff && bytes[1] === 0xfe) text = new TextDecoder('utf-16le', {fatal: true}).decode(bytes);
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) text = new TextDecoder('utf-16be', {fatal: true}).decode(bytes);
  else text = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
  if (text.includes('\0')) throw new Error('Unsupported text encoding.');
  return text;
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

export {crc32,zipEntries,decode,changes};
