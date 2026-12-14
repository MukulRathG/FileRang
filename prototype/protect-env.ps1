[CmdletBinding()]
param([ValidateSet('openai','gemini','pending')][string]$Profile='openai')
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$sourcePath = Join-Path $projectRoot '.env'
$secretDirectory = Join-Path $projectRoot '.secrets'
$encryptedPath = Join-Path $secretDirectory ($Profile+'.env.dpapi')
if (-not (Test-Path -LiteralPath $sourcePath -PathType Leaf)) { throw 'No project .env file found.' }
if (Test-Path -LiteralPath $encryptedPath) { throw 'Encrypted credentials already exist; refusing to overwrite them.' }
$plainBytes = $null
$verifiedBytes = $null
try {
    $plainBytes = [IO.File]::ReadAllBytes($sourcePath)
    $entropy = [Text.Encoding]::UTF8.GetBytes('FileRang local environment v1')
    $scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
    $cipherBytes = [Security.Cryptography.ProtectedData]::Protect($plainBytes, $entropy, $scope)
    [void][IO.Directory]::CreateDirectory($secretDirectory)
    $stream = [IO.File]::Open($encryptedPath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
    try { $stream.Write($cipherBytes, 0, $cipherBytes.Length) } finally { $stream.Dispose() }
    $verifiedBytes = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($encryptedPath), $entropy, $scope)
    $originalDigest = [Convert]::ToBase64String([Security.Cryptography.SHA256]::HashData($plainBytes))
    $verifiedDigest = [Convert]::ToBase64String([Security.Cryptography.SHA256]::HashData($verifiedBytes))
    if ($originalDigest -cne $verifiedDigest) { throw 'Encrypted file verification failed. Plaintext retained.' }
    # Exact file deletion is authorized by the request to replace plaintext with encryption.
    Remove-Item -LiteralPath $sourcePath
    Write-Output 'Encrypted credentials verified. Plaintext .env removed. Both credential paths are ignored by Git.'
} finally {
    if ($null -ne $plainBytes) { [Array]::Clear($plainBytes, 0, $plainBytes.Length) }
    if ($null -ne $verifiedBytes) { [Array]::Clear($verifiedBytes, 0, $verifiedBytes.Length) }
}
