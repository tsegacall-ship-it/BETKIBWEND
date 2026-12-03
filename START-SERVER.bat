@echo off
echo Starting Kasa Games Server...
echo.
cd /d "%~dp0"
set PORT=3000
node server.js
pause
