@echo off
setlocal EnableDelayedExpansion
REM Quick Start - Kasa Games Server
REM Double-click this file to start the server

cd /d "%~dp0"

color 0B
title Kasa Games - Quick Start
set "APP_URL=http://localhost:3000/cashier/redkeno/?silentPrint=1"
set "CHROME="

echo.
echo ========================================
echo    KASA GAMES - QUICK START
echo ========================================
echo.
echo Starting server...
echo.

REM Kill any existing process on port 3000
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING') do (
    taskkill /F /PID %%a >nul 2>&1
)

REM Get local IP for mobile access
set LOCAL_IP=
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do (
    set IP_TEMP=%%a
    set IP_TEMP=!IP_TEMP: =!
    echo !IP_TEMP! | findstr /r "^192\.168\." >nul
    if !errorlevel! equ 0 (
        set LOCAL_IP=!IP_TEMP!
        goto :found
    )
)
:found

if "%LOCAL_IP%"=="" set LOCAL_IP=localhost

echo ========================================
echo    SERVER STARTED!
echo ========================================
echo.
echo Computer: http://localhost:3000
if not "%LOCAL_IP%"=="localhost" (
    echo Mobile:   http://%LOCAL_IP%:3000
)
echo.
echo Press Ctrl+C to stop the server
echo ========================================
echo.

REM Start the server while this launcher waits for it to respond.
start "Kasa Games Server" /b node server.js

REM Find Chrome for silent POS printing.
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
)
if not defined CHROME if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
    set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
)
if not defined CHROME if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (
    set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
)

REM Wait up to 30 seconds for the cashier page to respond.
for /L %%i in (1,1,30) do (
    curl.exe --silent --output NUL --max-time 2 http://localhost:3000/cashier/redkeno/ >nul 2>&1
    if not errorlevel 1 goto :server_ready
    timeout /t 1 /nobreak >nul
)

echo.
echo The server did not respond within 30 seconds. Check the server output.
goto :finished

:server_ready
if not defined CHROME (
    echo.
    echo Chrome was not found. The server is running, but silent printing is unavailable.
    goto :finished
)

echo.
echo Opening cashier Red Keno with Chrome silent printing enabled...
start "" "%CHROME%" --user-data-dir="%LocalAppData%\GobezGamesCashierChrome" --kiosk-printing --autoplay-policy=no-user-gesture-required --app="%APP_URL%"

:finished
echo.
echo Press Ctrl+C to stop this launcher.
pause
