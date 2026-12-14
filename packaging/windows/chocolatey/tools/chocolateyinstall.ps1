$ErrorActionPreference = 'Stop'
$toolsDir = Split-Path -Parent $MyInvocation.MyCommand.Definition

$packageArgs = @{
  packageName    = 'vivarcdi'
  fileType       = 'exe'
  silentArgs     = '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART'
  validExitCodes = @(0)
  url            = '__URL__'
  checksum       = '__CHECKSUM__'
  checksumType   = 'sha256'
}

Install-ChocolateyPackage @packageArgs
