@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo This preview requires Node.js 22 or newer. The standalone HTML needs no server.
 pause
 exit /b 1
)
node server/start.mjs
pause
