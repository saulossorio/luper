@echo off
rem Starts Prompt Loop and opens it in the default browser. Close this window to stop it.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org and run this file again.
  pause
  exit /b 1
)
if "%PORT%"=="" set PORT=4317
set OPEN_BROWSER=1
node server.mjs
pause
