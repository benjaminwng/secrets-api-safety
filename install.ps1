<#
.SYNOPSIS
    One-command installer for the secrets-api-safety Agent Skill on Windows (Codex, user scope).

.DESCRIPTION
    Downloads the public GitHub repository archive (git is NOT required) and copies the skill
    into %USERPROFILE%\.agents\skills\secrets-api-safety.
    No administrator rights are needed. Re-running the script updates the installed files.

.EXAMPLE
    irm https://raw.githubusercontent.com/benjaminwng/secrets-api-safety/main/install.ps1 | iex
#>
param(
    [string]$SkillsRoot = (Join-Path $HOME '.agents\skills')
)

$previousErrorAction = $ErrorActionPreference
$ErrorActionPreference = 'Stop'
$staging = $null
$zipPath = $null
try {
    $zipUrl = 'https://codeload.github.com/benjaminwng/secrets-api-safety/zip/refs/heads/main'
    $target = Join-Path $SkillsRoot 'secrets-api-safety'
    $staging = Join-Path ([System.IO.Path]::GetTempPath()) ('secrets-api-safety-' + [guid]::NewGuid().ToString('N'))
    $zipPath = "$staging.zip"

    # Windows PowerShell 5.1 may default to an older TLS version; GitHub needs TLS 1.2+.
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }

    Write-Host 'Downloading secrets-api-safety ...'
    Invoke-WebRequest -Uri $zipUrl -OutFile $zipPath -UseBasicParsing

    Write-Host 'Installing ...'
    Expand-Archive -LiteralPath $zipPath -DestinationPath $staging -Force
    $source = Join-Path $staging 'secrets-api-safety-main'
    if (-not (Test-Path -LiteralPath (Join-Path $source 'SKILL.md'))) {
        throw 'Downloaded archive does not contain SKILL.md.'
    }

    New-Item -ItemType Directory -Force -Path $target | Out-Null
    Get-ChildItem -Force -LiteralPath $source | Copy-Item -Destination $target -Recurse -Force

    if (-not (Test-Path -LiteralPath (Join-Path $target 'SKILL.md'))) {
        throw "Verification failed: $target\SKILL.md not found."
    }
    $count = @(Get-ChildItem -Recurse -File -Force -LiteralPath $target).Count
    Write-Host ''
    Write-Host "Installed secrets-api-safety ($count files) to: $target" -ForegroundColor Green
    Write-Host 'Open a NEW Codex session to use it.'
}
catch {
    Write-Host ''
    Write-Host "Install failed: $($_.Exception.Message)" -ForegroundColor Red
    throw
}
finally {
    $ErrorActionPreference = 'SilentlyContinue'
    if ($zipPath -and (Test-Path -LiteralPath $zipPath)) { Remove-Item -LiteralPath $zipPath -Force }
    if ($staging -and (Test-Path -LiteralPath $staging)) { Remove-Item -LiteralPath $staging -Recurse -Force }
    $ErrorActionPreference = $previousErrorAction
}
