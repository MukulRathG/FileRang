[CmdletBinding()]
param([ValidateRange(1024,65535)][int]$Port=4317, [switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
$encryptedPath = Join-Path $PSScriptRoot '../.secrets/gemini.env.dpapi'
if (-not (Test-Path -LiteralPath $encryptedPath -PathType Leaf)) { throw 'Encrypted Gemini configuration is missing. Use node prototype/lookup-server.js for saved examples only.' }
$names = @('GEMINI_API_KEY','GEMINI_MODEL','FILERANG_PORT')
$previous = @{}
foreach ($name in $names) { $previous[$name] = [Environment]::GetEnvironmentVariable($name,'Process') }
$plainBytes = $null
$settings = @{}
try {
    $entropy = [Text.Encoding]::UTF8.GetBytes('FileRang local environment v1')
    try { $plainBytes = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($encryptedPath), $entropy, [Security.Cryptography.DataProtectionScope]::CurrentUser) }
    catch { throw 'Cannot decrypt Gemini settings for the current Windows account.' }
    $plainText = [Text.Encoding]::UTF8.GetString($plainBytes).TrimStart([char]0xFEFF)
    foreach ($line in ($plainText -split '\r?\n')) {
        if ($line -match '^\s*(?:export\s+)?(GEMINI_API_KEY|GEMINI_MODEL)\s*=\s*(.*?)\s*$') {
            $settingName = $Matches[1]
            $settingValue = $Matches[2]
            if ($settingValue.Length -ge 2 -and (($settingValue.StartsWith('"') -and $settingValue.EndsWith('"')) -or ($settingValue.StartsWith("'") -and $settingValue.EndsWith("'")))) {
                $settingValue = $settingValue.Substring(1,$settingValue.Length-2)
            } else { $settingValue = ($settingValue -replace '\s+#.*$', '').Trim() }
            $settings[$settingName] = $settingValue
        }
    }
    if (-not $settings['GEMINI_API_KEY'] -or $settings['GEMINI_MODEL'] -notmatch '^(?:models/)?gemini-[A-Za-z0-9._-]+$') { throw 'Encrypted configuration must contain a Gemini key and valid model.' }
    if ($CheckOnly) { Write-Output 'Encrypted Gemini settings are valid. No server or API request started.' }
    else {
        foreach ($name in @('GEMINI_API_KEY','GEMINI_MODEL')) { [Environment]::SetEnvironmentVariable($name,$settings[$name],'Process') }
        [Environment]::SetEnvironmentVariable('FILERANG_PORT',[string]$Port,'Process')
        & node (Join-Path $PSScriptRoot 'lookup-server.js')
        if ($LASTEXITCODE -ne 0) { throw 'Lookup server stopped with an error.' }
    }
} finally {
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name,$previous[$name],'Process') }
    if ($null -ne $plainBytes) { [Array]::Clear($plainBytes,0,$plainBytes.Length) }
    $plainText = $null; $line = $null; $settingValue = $null
    $settings.Clear()
}
