@echo off
rem Starts ATHAR on this machine: the API on port 8010 and the web app on port 3010.
rem The work is done by tools\launcher.ps1, which installs nothing.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\launcher.ps1" start
set "CODE=%ERRORLEVEL%"
rem Opened by double-click, the window would close before it can be read.
echo %cmdcmdline% | findstr /i /c:"%~nx0" >nul && pause
exit /b %CODE%
