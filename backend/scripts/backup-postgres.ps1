param(
  [string]$ContainerName = 'college_erp_postgres',
  [string]$DbUser = 'erp_user',
  [string]$DbName = 'college_erp',
  [string]$BackupDir = "$PSScriptRoot\backups",
  [int]$RetentionDays = 14
)

$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$timestamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$backupFile = Join-Path $BackupDir "${DbName}_${timestamp}.dump"
$containerTmp = '/tmp/erp_backup.dump'

docker exec $ContainerName pg_dump -U $DbUser -Fc -f $containerTmp $DbName
if ($LASTEXITCODE -ne 0) {
  throw "pg_dump failed inside container $ContainerName"
}

docker cp "${ContainerName}:${containerTmp}" $backupFile
docker exec $ContainerName rm -f $containerTmp | Out-Null

if (-not (Test-Path $backupFile) -or (Get-Item $backupFile).Length -eq 0) {
  throw "Backup failed: $backupFile is missing or empty"
}

Get-ChildItem -Path $BackupDir -Filter "${DbName}_*.dump" |
  Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$RetentionDays) } |
  Remove-Item -Force

Write-Output "Backup created: $backupFile ($((Get-Item $backupFile).Length) bytes)"
