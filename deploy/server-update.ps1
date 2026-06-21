#Requires -Version 5.1
<#
.SYNOPSIS
  远程拉取最新镜像并重建 quizforge 容器（不重新上传题库/runtime）。

.PARAMETER Interactive
  ssh 使用密码交互。

.EXAMPLE
  $env:DEPLOY_SSH_TARGET = "user@192.168.1.155"
  .\deploy\server-update.ps1
#>
[CmdletBinding()]
param(
    [switch] $Interactive
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "lib\DeployConfig.ps1")

$remoteSh = @"
set -e
cd '$DeployRemoteRootEsc'
export DOCKER_DEFAULT_PLATFORM=`${DOCKER_DEFAULT_PLATFORM:-linux/amd64}
docker login -u dabaoshu 2>/dev/null || true
docker pull '$DeployDockerImage'
docker stop '$DeployContainerName' 2>/dev/null || true
docker rm '$DeployContainerName' 2>/dev/null || true
docker compose -p quizforge -f '$DeployComposeFile' --env-file '$DeployEnvFile' up -d --force-recreate
docker ps --filter name=^/${DeployContainerName}`$ --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
"@

Write-Host "=== Update $DeployDockerImage on ${DeploySshTarget} ===" -ForegroundColor Cyan
if ($Interactive) {
    ssh $DeploySshTarget $remoteSh
}
else {
    ssh -o BatchMode=yes $DeploySshTarget $remoteSh
}

Write-Host "Done." -ForegroundColor Green
