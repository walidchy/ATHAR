@echo off
rem Stops the two processes that Start-ATHAR.bat started, and nothing else.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\launcher.ps1" stop
set "CODE=%ERRORLEVEL%"
echo %cmdcmdline% | findstr /i /c:"%~nx0" >nul && pause
exit /b %CODE%
