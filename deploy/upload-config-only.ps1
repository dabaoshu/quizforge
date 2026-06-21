#Requires -Version 5.1
<#
.SYNOPSIS
  仅上传 deploy 配置与 questions.json，不 pull/重启容器。

.PARAMETER Interactive
  scp/ssh 密码交互。

.PARAMETER SyncRuntime
  上传本机 server/data/runtime（慎用）。

.EXAMPLE
  .\deploy\upload-config-only.ps1
#>
[CmdletBinding()]
param(
    [switch] $Interactive,
    [switch] $SyncRuntime
)

$ErrorActionPreference = "Stop"
$LocalProjectRoot = Split-Path $PSScriptRoot -Parent
. (Join-Path $PSScriptRoot "lib\DeployConfig.ps1")

function Invoke-Scp {
    param([string[]] $ScpArgs)
    if ($Interactive) { & scp @ScpArgs }
    else { & scp -o BatchMode=yes @ScpArgs }
}

function Invoke-Ssh {
    param([string] $RemoteCommand)
    if ($Interactive) { & ssh $DeploySshTarget $RemoteCommand }
    else { & ssh -o BatchMode=yes $DeploySshTarget $RemoteCommand }
}

Invoke-Ssh "mkdir -p '$DeployRemoteRootEsc/server/data/runtime/progress' '$DeployRemoteRootEsc/logs'"

Write-Host "Upload deploy/* -> ${DeployRemoteRoot}/" -ForegroundColor Cyan
Invoke-Scp @(
    "-r",
    (Join-Path $LocalProjectRoot "deploy\*"),
    "${DeploySshTarget}:${DeployRemoteRoot}/"
)

$qLocal = Join-Path $LocalProjectRoot "server\data\questions.json"
if (Test-Path $qLocal) {
    Write-Host "Upload questions.json" -ForegroundColor Cyan
    Invoke-Scp @($qLocal, "${DeploySshTarget}:${DeployRemoteRoot}/server/data/questions.json")
}

if ($SyncRuntime) {
    $rt = Join-Path $LocalProjectRoot "server\data\runtime"
    if (Test-Path $rt) {
        Write-Host "Upload runtime/ (overwrites remote)" -ForegroundColor Yellow
        Invoke-Scp @("-r", "$rt\*", "${DeploySshTarget}:${DeployRemoteRoot}/server/data/runtime/")
    }
}

Write-Host "Config upload done (no container restart)." -ForegroundColor Green
