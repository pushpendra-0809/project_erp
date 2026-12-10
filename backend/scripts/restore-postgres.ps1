param(
  [Parameter(Mandatory = $true)]
  [string]$BackupFile,
  [string]$ContainerName = 'college_erp_postgres',
  [string]$DbUser = 'erp_user',
  [string]$DbName = 'college_erp'
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path $BackupFile)) {
  throw "Backup file not found: $BackupFile"
}

$containerTmp = '/tmp/erp_restore.dump'
docker cp $BackupFile "${ContainerName}:${containerTmp}"
if ($LASTEXITCODE -ne 0) {
  throw "Failed to copy backup into container $ContainerName"
}

try {
  docker exec $ContainerName pg_restore -U $DbUser -d $DbName --clean --if-exists --no-owner $containerTmp
  if ($LASTEXITCODE -ne 0) {
    throw "pg_restore failed"
  }
} finally {
  docker exec $ContainerName rm -f $containerTmp | Out-Null
}

Write-Output "Restore completed from: $BackupFile"
