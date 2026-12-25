@echo off
setlocal EnableDelayedExpansion
title ATHAR — Local Launcher

echo ========================================================
echo   ATHAR - Human Knowledge Transfer Platform
echo   Born in Morocco. Built for humanity.
echo ========================================================
echo.

set "ROOT_DIR=%~dp0"
set "PID_FILE=%ROOT_DIR%.athar_pids.txt"

where python >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Python not found in PATH. Install Python 3.11+ first.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found in PATH. Install Node.js 20+ first.
  pause
  exit /b 1
)

if not exist "%ROOT_DIR%.env" (
  if exist "%ROOT_DIR%.env.example" (
    copy "%ROOT_DIR%.env.example" "%ROOT_DIR%.env" >nul
    echo [INFO] Created .env from .env.example (review SESSION_SECRET before production).
  )
)

if not exist "%ROOT_DIR%.venv\Scripts\python.exe" (
  echo [ERROR] Virtual environment missing at .venv. Run: python -m venv .venv
  pause
  exit /b 1
)

if not exist "%ROOT_DIR%apps\web\node_modules" (
  echo [ERROR] Frontend dependencies missing. Run: cd apps\web ^&^& npm install
  pause
  exit /b 1
)

netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul
if not errorlevel 1 (
  echo [WARN] Port 8000 is already in use. Stop conflicting service first.
)

netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul
if not errorlevel 1 (
  echo [WARN] Port 3000 is already in use. Stop conflicting service first.
)

echo [1/3] Ensuring database schema and initial fixtures...
pushd "%ROOT_DIR%apps\api"
"%ROOT_DIR%.venv\Scripts\python.exe" -m app.seed
popd

echo [2/3] Starting ATHAR FastAPI backend on http://localhost:8000 ...
start "ATHAR-API" /D "%ROOT_DIR%apps\api" cmd /c ""%ROOT_DIR%.venv\Scripts\python.exe" -m uvicorn app.main:app --reload --port 8000"

echo [3/3] Starting ATHAR Next.js frontend on http://localhost:3000 ...
start "ATHAR-WEB" /D "%ROOT_DIR%apps\web" cmd /c "npm run dev"

echo.
echo Services started:
echo   Web App : http://localhost:3000
echo   API     : http://localhost:8000
echo   OpenAPI : http://localhost:8000/docs
echo.
echo Demo accounts (development only):
echo   Admin    : admin@athar.example    / AtharAdmin!2026
echo   Reviewer : reviewer@athar.example / AtharReview!2026
echo   Learner  : learner@athar.example  / AtharLearn!2026
echo.
echo Run Stop-ATHAR.bat to stop only ATHAR windows.
endlocal
