#Requires -Version 5.1
<#
.SYNOPSIS
  首次或全量部署：上传 deploy/ 与题库，远程 pull 镜像并启动 quizforge 容器。

.DESCRIPTION
  二开用：目标机、路径、镜像名通过环境变量或 deploy/.env 配置，脚本内不写死生产密码。
  远程仅 docker stop/rm 容器名 quizforge，避免 docker compose down 误伤同项目其它服务。

.PARAMETER Interactive
  scp/ssh 使用密码交互（未配置公钥时）。

.PARAMETER SyncRuntime
  同时上传本机 server/data/runtime（会覆盖服务器已有用户与进度，慎用）。

.EXAMPLE
  $env:DEPLOY_SSH_TARGET = "user@192.168.1.155"
  .\deploy\server-first-deploy.ps1

.EXAMPLE
  .\deploy\server-first-deploy.ps1 -Interactive -SyncRuntime
#>
[CmdletBinding()]
param(
    [switch] $Interactive,
    [switch] $SyncRuntime
)

$ErrorActionPreference = "Stop"
$LocalProjectRoot = Split-Path $PSScriptRoot -Parent
. (Join-Path $PSScriptRoot "lib\DeployConfig.ps1")

$sshOpts = if ($Interactive) { @() } else { @("-o", "BatchMode=yes") }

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

Write-Host "=== Upload deploy bundle -> ${DeploySshTarget}:${DeployRemoteRoot} ===" -ForegroundColor Cyan
$configOnly = Join-Path $PSScriptRoot "upload-config-only.ps1"
if (Test-Path $configOnly) {
    $cfgArgs = @()
    if ($Interactive) { $cfgArgs += "-Interactive" }
    if ($SyncRuntime) { $cfgArgs += "-SyncRuntime" }
    & $configOnly @cfgArgs
}
else {
    Invoke-Ssh "mkdir -p '$DeployRemoteRootEsc/server/data/runtime/progress' '$DeployRemoteRootEsc/logs'"
    Invoke-Scp @(
        "-r",
        (Join-Path $LocalProjectRoot "deploy\*"),
        "${DeploySshTarget}:${DeployRemoteRoot}/"
    )
    $qLocal = Join-Path $LocalProjectRoot "server\data\questions.json"
    if (Test-Path $qLocal) {
        Invoke-Scp @($qLocal, "${DeploySshTarget}:${DeployRemoteRoot}/server/data/questions.json")
    }
    if ($SyncRuntime) {
        $rt = Join-Path $LocalProjectRoot "server\data\runtime"
        if (Test-Path $rt) {
            Invoke-Scp @("-r", "$rt\*", "${DeploySshTarget}:${DeployRemoteRoot}/server/data/runtime/")
        }
    }
}

$remoteSh = @"
set -e
cd '$DeployRemoteRootEsc'
mkdir -p server/data/runtime/progress logs
if [ ! -f server/data/questions.json ]; then
  docker pull '$DeployDockerImage'
  docker run --rm '$DeployDockerImage' cat /app/server/data/questions.json > server/data/questions.json
fi
export DOCKER_DEFAULT_PLATFORM=`${DOCKER_DEFAULT_PLATFORM:-linux/amd64}
docker login -u dabaoshu 2>/dev/null || true
docker pull '$DeployDockerImage'
docker stop '$DeployContainerName' 2>/dev/null || true
docker rm '$DeployContainerName' 2>/dev/null || true
docker compose -p quizforge -f '$DeployComposeFile' --env-file '$DeployEnvFile' up -d --force-recreate
docker ps --filter name=^/${DeployContainerName}`$ --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
"@

Write-Host "=== Remote: pull & start ($DeployContainerName) ===" -ForegroundColor Cyan
Invoke-Ssh $remoteSh

Write-Host ""
Write-Host "Done. Check PUBLIC_BASE_URL in remote .env (e.g. http://<host>:<port>/quizforge/)" -ForegroundColor Green
