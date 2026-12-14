[CmdletBinding()]
param([switch]$CheckOnly, [switch]$Diagnose, [switch]$Resume, [switch]$AbstentionV2, [switch]$IdentityV3, [ValidateSet('openai','gemini')][string]$Provider='openai')
$ErrorActionPreference = 'Stop'
if($AbstentionV2 -and $Provider -ne 'gemini'){throw 'The v2 abstention experiment requires Gemini.'}
if($IdentityV3 -and $Provider -ne 'gemini'){throw 'The v3 identity experiment requires Gemini.'}
if($IdentityV3 -and $AbstentionV2){throw 'Select only one experiment version.'}
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$encryptedPath = Join-Path $projectRoot ('.secrets/'+$Provider+'.env.dpapi')
if (-not (Test-Path -LiteralPath $encryptedPath -PathType Leaf)) { throw 'Encrypted credentials missing. Run prototype/protect-env.ps1 first.' }
$plainBytes = $null
$keyName = if($Provider -eq 'gemini') {'GEMINI_API_KEY'} else {'OPENAI_API_KEY'}
$modelName = if($Provider -eq 'gemini') {'GEMINI_MODEL'} else {'OPENAI_MODEL'}
$oldKey = [Environment]::GetEnvironmentVariable($keyName, 'Process')
$oldModel = [Environment]::GetEnvironmentVariable($modelName, 'Process')
$oldProvider = [Environment]::GetEnvironmentVariable('MODEL_PROVIDER', 'Process')
$settings = @{}
try {
    $entropy = [Text.Encoding]::UTF8.GetBytes('FileRang local environment v1')
    try { $plainBytes = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($encryptedPath), $entropy, [Security.Cryptography.DataProtectionScope]::CurrentUser) }
    catch { throw 'Cannot decrypt these credentials for the current Windows account.' }
    $plainText = [Text.Encoding]::UTF8.GetString($plainBytes).TrimStart([char]0xFEFF)
    foreach ($line in ($plainText -split '\r?\n')) {
        if ($line -match '^\s*(?:export\s+)?(OPENAI_API_KEY|OPENAI_MODEL|GEMINI_API_KEY|GEMINI_MODEL)\s*=\s*(.*?)\s*$') {
            $settingName = $Matches[1]
            $settingValue = $Matches[2]
            if ($settingValue.Length -ge 2 -and (($settingValue.StartsWith('"') -and $settingValue.EndsWith('"')) -or ($settingValue.StartsWith("'") -and $settingValue.EndsWith("'")))) {
                $settingValue = $settingValue.Substring(1, $settingValue.Length - 2)
            } else { $settingValue = ($settingValue -replace '\s+#.*$', '').Trim() }
            $settings[$settingName] = $settingValue
        }
    }
    if (-not $settings[$keyName] -or -not $settings[$modelName]) { throw 'Encrypted file must configure the selected provider API key and model.' }
    if ($settings[$modelName] -notmatch '^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,100}$') { throw 'Invalid model name in encrypted configuration.' }
    if ($CheckOnly) {
        Write-Output 'Encrypted configuration decrypts successfully; required settings are present. No API call made.'
    } else {
        [Environment]::SetEnvironmentVariable($keyName, $settings[$keyName], 'Process')
        [Environment]::SetEnvironmentVariable($modelName, $settings[$modelName], 'Process')
        [Environment]::SetEnvironmentVariable('MODEL_PROVIDER', $Provider, 'Process')
        if ($Diagnose) { & node (Join-Path $PSScriptRoot 'diagnose-api.js') }
        elseif ($IdentityV3 -and $Resume) { & node (Join-Path $PSScriptRoot 'evaluate-identity-v3.js') --live --resume }
        elseif ($IdentityV3) { & node (Join-Path $PSScriptRoot 'evaluate-identity-v3.js') --live }
        elseif ($AbstentionV2 -and $Resume) { & node (Join-Path $PSScriptRoot 'evaluate-abstention-v2.js') --live --resume }
        elseif ($AbstentionV2) { & node (Join-Path $PSScriptRoot 'evaluate-abstention-v2.js') --live }
        elseif ($Resume) { & node (Join-Path $PSScriptRoot 'compare-analyzers.js') --live --resume }
        else { & node (Join-Path $PSScriptRoot 'compare-analyzers.js') --live }
        if ($LASTEXITCODE -ne 0) { throw 'Comparison runner failed. Credentials were not written to disk.' }
    }
} finally {
    [Environment]::SetEnvironmentVariable($keyName, $oldKey, 'Process')
    [Environment]::SetEnvironmentVariable($modelName, $oldModel, 'Process')
    [Environment]::SetEnvironmentVariable('MODEL_PROVIDER', $oldProvider, 'Process')
    if ($null -ne $plainBytes) { [Array]::Clear($plainBytes, 0, $plainBytes.Length) }
    $plainText = $null
    $settingValue = $null
    $settings.Clear()
}
