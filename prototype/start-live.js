'use strict';
const path = require('node:path');
const {execFile} = require('node:child_process');
const {startLookupServer} = require('./lookup-server');
async function loadSettings() {
  if (process.platform !== 'win32') throw new Error('Encrypted Gemini settings require the Windows account that saved them.');
  const script = `$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
try {
  $entropy = [Text.Encoding]::UTF8.GetBytes('FileRang local environment v1')
  $bytes = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($env:FILERANG_ENCRYPTED_CONFIG),$entropy,[Security.Cryptography.DataProtectionScope]::CurrentUser)
  [Console]::Write([Convert]::ToBase64String($bytes))
} finally { if ($null -ne $bytes) { [Array]::Clear($bytes,0,$bytes.Length) } }`;
  const output = await new Promise((resolve,reject) => execFile('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],
    {windowsHide:true, maxBuffer:65536, env:{...process.env,FILERANG_ENCRYPTED_CONFIG:path.join(__dirname,'../.secrets/gemini.env.dpapi')}},
    (error,stdout) => error ? reject(new Error('Cannot load encrypted Gemini settings. Use npm start for local-only review.')) : resolve(stdout)));
  const bytes = Buffer.from(output.trim(),'base64');
  try {
    const settings = {};
    for (const line of bytes.toString('utf8').replace(/^\uFEFF/,'').split(/\r?\n/)) {
      const match = line.match(/^\s*(?:export\s+)?(GEMINI_API_KEY|GEMINI_MODEL)\s*=\s*(.*?)\s*$/);
      if (!match) continue;
      let value = match[2];
      if (/^(["']).*\1$/.test(value)) value = value.slice(1,-1); else value = value.replace(/\s+#.*$/,'').trim();
      settings[match[1]] = value;
    }
    if (!settings.GEMINI_API_KEY || !/^(?:models\/)?gemini-[A-Za-z0-9._-]+$/.test(settings.GEMINI_MODEL)) throw new Error('Encrypted Gemini configuration is invalid.');
    return {apiKey:settings.GEMINI_API_KEY, model:settings.GEMINI_MODEL};
  } finally {bytes.fill(0);}
}
if (require.main === module) loadSettings().then(analyzerOptions => startLookupServer({liveEnabled:true,analyzerOptions})).catch(() => {console.error('Cannot load encrypted Gemini settings. Use npm start for local-only review.'); process.exitCode=1;});
module.exports = {loadSettings};
