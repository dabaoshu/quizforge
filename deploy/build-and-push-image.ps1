#Requires -Version 5.1
<#
.SYNOPSIS
  本地构建并推送 Docker 镜像到 Hub。

.DESCRIPTION
  默认镜像 dabaoshu/quizforge:latest，可通过环境变量 DOCKER_IMAGE 覆盖。

.EXAMPLE
  cd ai-quiz
  .\deploy\build-and-push-image.ps1

.EXAMPLE
  $env:DOCKER_IMAGE = "yourname/quizforge:1.0.0"
  .\deploy\build-and-push-image.ps1
#>
[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
$LocalProjectRoot = Split-Path $PSScriptRoot -Parent
. (Join-Path $PSScriptRoot "lib\DeployConfig.ps1")

Set-Location $LocalProjectRoot

Write-Host "=== docker login (dabaoshu) ===" -ForegroundColor Cyan
docker login -u dabaoshu
if ($LASTEXITCODE -ne 0) { throw "docker login failed" }

Write-Host "=== docker build -> $DeployDockerImage ===" -ForegroundColor Cyan
docker build -t $DeployDockerImage .
if ($LASTEXITCODE -ne 0) { throw "docker build failed" }

Write-Host "=== docker push ===" -ForegroundColor Cyan
docker push $DeployDockerImage
if ($LASTEXITCODE -ne 0) { throw "docker push failed" }

Write-Host "Pushed: $DeployDockerImage" -ForegroundColor Green
