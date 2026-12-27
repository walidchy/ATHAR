@echo off
rem Renders the trailer of ATHAR into the folder "out", then checks it.
rem It keeps to this folder. Words after its name are passed on: "Render-ATHAR-Video.bat thumbnail".
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo   Node.js is not installed. Version 20.9 or later is needed: https://nodejs.org
  goto failed
)
if not exist "node_modules\@remotion\cli" (
  echo   The packages the film is made with are missing. They go into this folder only,
  echo   and take about 700 MB with the browser that draws the pictures.
  choice /c YN /m "  Install them now"
  if errorlevel 2 goto failed
  call npm ci
  if errorlevel 1 goto failed
)

echo   Rendering. It takes about 40 minutes, and the computer can be used meanwhile.
node scripts\render.mjs %*
if errorlevel 1 goto failed
if "%~1"=="" node scripts\check.mjs
if errorlevel 1 goto failed
echo.
echo   The films are in %~dp0out
if "%~1"=="" start "" "%~dp0out"
set "CODE=0"
goto end

:failed
set "CODE=1"

:end
rem Opened by double-click, the window would close before it can be read.
echo %cmdcmdline% | findstr /i /c:"%~nx0" >nul && pause
exit /b %CODE%
