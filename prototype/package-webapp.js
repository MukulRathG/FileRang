'use strict';
const fs = require('node:fs/promises'), path = require('node:path'), zlib = require('node:zlib');
const {crc32} = require('./local-files');
async function packageWebapp() {
  const root = path.join(__dirname,'..'), prefix = 'FileRang-webapp';
  const files = ['package.json','README.md','.env.example'];
  const allowed = new Set(['.js','.json','.html','.css','.txt','.svg','.webmanifest','.ps1','.md']);
  async function walk(relative) {
    for (const entry of await fs.readdir(path.join(root,relative),{withFileTypes:true})) {
      if (entry.isSymbolicLink() || ['.secrets','.git','node_modules'].includes(entry.name)) continue;
      const file = path.join(relative,entry.name);
      if (entry.isDirectory()) await walk(file); else if (entry.isFile() && allowed.has(path.extname(file))) files.push(file);
    }
  }
  await walk('prototype');
  const chunks = [], directory = []; let offset = 0;
  for (const file of files.sort()) {
    const bytes = await fs.readFile(path.join(root,file)), compressed = zlib.deflateRawSync(bytes);
    const name = Buffer.from(`${prefix}/${file.replaceAll('\\','/')}`), local = Buffer.alloc(30), central = Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20,4); local.writeUInt16LE(0x800,6); local.writeUInt16LE(8,8); local.writeUInt16LE(33,12);
    local.writeUInt32LE(crc32(bytes),14); local.writeUInt32LE(compressed.length,18); local.writeUInt32LE(bytes.length,22); local.writeUInt16LE(name.length,26);
    central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20,4); central.writeUInt16LE(20,6); central.writeUInt16LE(0x800,8); central.writeUInt16LE(8,10); central.writeUInt16LE(33,14);
    central.writeUInt32LE(crc32(bytes),16); central.writeUInt32LE(compressed.length,20); central.writeUInt32LE(bytes.length,24); central.writeUInt16LE(name.length,28); central.writeUInt32LE(offset,42);
    chunks.push(local,name,compressed); directory.push(central,name); offset += local.length+name.length+compressed.length;
  }
  const central = Buffer.concat(directory), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(files.length,8); end.writeUInt16LE(files.length,10); end.writeUInt32LE(central.length,12); end.writeUInt32LE(offset,16);
  await fs.mkdir(path.join(root,'artifacts'),{recursive:true});
  const target = path.join(root,'artifacts','FileRang-webapp-0.2.0.zip');
  await fs.writeFile(target,Buffer.concat([...chunks,central,end]));
  return {target,files};
}
if (require.main === module) packageWebapp().then(({target,files})=>console.log(`Packaged ${files.length} files: ${target}\nCredentials, local notes and preview logs are excluded.`)).catch(()=>{console.error('Packaging failed.');process.exitCode=1;});
module.exports = {packageWebapp};
