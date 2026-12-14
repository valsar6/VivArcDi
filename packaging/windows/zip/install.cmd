@echo off
setlocal
pushd "%~dp0"
"engine\vivarcdi-setup-engine.exe" install %*
set "exit_code=%ERRORLEVEL%"
popd
if not "%exit_code%"=="0" echo VivArcDi install failed with exit code %exit_code%.
if "%exit_code%"=="0" echo VivArcDi is now active in Vivaldi.
exit /b %exit_code%
