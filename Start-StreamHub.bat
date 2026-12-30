@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 20 or newer is required. Install Node.js, then run this file again.
  pause
  exit /b 1
)

echo Starting a local bridge to the live StreamHub addon.
echo Add this URL in Stremio:
echo http://127.0.0.1:7010/manifest.json
echo.

node "%~dp0Start-StreamHub.mjs"
pause
exit /b %ERRORLEVEL%
