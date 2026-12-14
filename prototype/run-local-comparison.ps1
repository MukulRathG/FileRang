[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][ValidateSet('ollama','local-openai')][string]$Provider,
    [Parameter(Mandatory=$true)][string]$Model,
    [string]$BaseUrl
)
$ErrorActionPreference = 'Stop'
$oldProvider = [Environment]::GetEnvironmentVariable('MODEL_PROVIDER','Process')
$oldModel = [Environment]::GetEnvironmentVariable('LOCAL_LLM_MODEL','Process')
$oldUrl = [Environment]::GetEnvironmentVariable('LOCAL_LLM_URL','Process')
try {
    [Environment]::SetEnvironmentVariable('MODEL_PROVIDER',$Provider,'Process')
    [Environment]::SetEnvironmentVariable('LOCAL_LLM_MODEL',$Model,'Process')
    [Environment]::SetEnvironmentVariable('LOCAL_LLM_URL',$BaseUrl,'Process')
    & node (Join-Path $PSScriptRoot 'compare-analyzers.js') --live
    if ($LASTEXITCODE -ne 0) { throw 'Local comparison did not complete successfully.' }
} finally {
    [Environment]::SetEnvironmentVariable('MODEL_PROVIDER',$oldProvider,'Process')
    [Environment]::SetEnvironmentVariable('LOCAL_LLM_MODEL',$oldModel,'Process')
    [Environment]::SetEnvironmentVariable('LOCAL_LLM_URL',$oldUrl,'Process')
}
