$ErrorActionPreference = 'Stop'

$uninstaller = Join-Path $env:LOCALAPPDATA 'Programs\VivArcDi\unins000.exe'
$silentArgs = '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART'
$validExitCodes = @(0)

if (-not (Test-Path $uninstaller)) {
  Write-Host 'VivArcDi is already uninstalled.'
  exit 0
}

$process = Start-Process -FilePath $uninstaller -ArgumentList $silentArgs -Wait -PassThru
if ($validExitCodes -notcontains $process.ExitCode) {
  throw "VivArcDi uninstaller exited with code $($process.ExitCode)."
}
