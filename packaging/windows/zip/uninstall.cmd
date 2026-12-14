@echo off
setlocal
if /i "%~1"=="--vivarcdi-self-delete" goto self_delete
pushd "%~dp0"
"engine\vivarcdi-setup-engine.exe" uninstall %*
set "exit_code=%ERRORLEVEL%"
popd
if not "%exit_code%"=="0" echo VivArcDi uninstall failed with exit code %exit_code%.
if not "%exit_code%"=="0" exit /b %exit_code%
echo VivArcDi was removed from Vivaldi.
set "folder=%~dp0"
set "folder=%folder:~0,-1%"
copy /y "%~f0" "%TEMP%\vivarcdi-uninstall.cmd" >nul
start "" /b "%TEMP%\vivarcdi-uninstall.cmd" --vivarcdi-self-delete "%folder%"
exit /b 0

:self_delete
ping -n 2 127.0.0.1 >nul
rmdir /s /q "%~2"
del "%~f0"
exit /b 0
