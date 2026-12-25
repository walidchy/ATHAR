@echo off
setlocal
echo Stopping ATHAR-owned development windows...

taskkill /FI "WINDOWTITLE eq ATHAR-API*" /T /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq ATHAR-WEB*" /T /F >nul 2>nul

echo Done. Only ATHAR-API and ATHAR-WEB windows were targeted.
endlocal
