@echo off
setlocal
pushd "%~dp0"
"engine\vivarcdi-setup-engine.exe" uninstall %*
set "exit_code=%ERRORLEVEL%"
popd
if not "%exit_code%"=="0" echo VivArcDi uninstall failed with exit code %exit_code%.
if "%exit_code%"=="0" echo VivArcDi was removed from Vivaldi.
exit /b %exit_code%
