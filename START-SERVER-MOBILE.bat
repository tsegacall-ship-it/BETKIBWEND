@echo off
setlocal enabledelayedexpansion
color 0A
title Kasa Games - Server Startup (Mobile Ready)

echo.
echo ========================================
echo    KASA GAMES - MOBILE SERVER STARTUP
echo ========================================
echo.

REM Step 1: Check Node.js
echo [1/7] Checking Node.js installation...
where node >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] Node.js is not installed!
    echo Please install from: https://nodejs.org
    pause
    exit /b 1
)
node --version
echo [OK] Node.js is installed
echo.

REM Step 2: Check dependencies
echo [2/7] Checking dependencies...
if not exist "node_modules\" (
    echo [WARNING] Installing dependencies...
    call npm install
    if %errorlevel% neq 0 (
        color 0C
        echo [ERROR] Failed to install dependencies!
        pause
        exit /b 1
    )
)
echo [OK] Dependencies ready
echo.

REM Step 3: Kill existing processes
echo [3/7] Cleaning up port 3000...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING') do (
    taskkill /F /PID %%a >nul 2>&1
)
echo [OK] Port 3000 available
echo.

REM Step 4: Detect ALL network IPs
echo [4/7] Detecting network interfaces...
set IP_COUNT=0
set IP_LIST=

for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do (
    set IP_TEMP=%%a
    set IP_TEMP=!IP_TEMP: =!
    
    REM Check if it's a private network IP
    echo !IP_TEMP! | findstr /r "^192\.168\." >nul
    if !errorlevel! equ 0 (
        set /a IP_COUNT+=1
        set IP_LIST=!IP_LIST! !IP_TEMP!
        set MOBILE_IP=!IP_TEMP!
    )
    
    echo !IP_TEMP! | findstr /r "^10\." >nul
    if !errorlevel! equ 0 (
        set /a IP_COUNT+=1
        set IP_LIST=!IP_LIST! !IP_TEMP!
        set MOBILE_IP=!IP_TEMP!
    )
    
    echo !IP_TEMP! | findstr /r "^172\." >nul
    if !errorlevel! equ 0 (
        set /a IP_COUNT+=1
        set IP_LIST=!IP_LIST! !IP_TEMP!
        set MOBILE_IP=!IP_TEMP!
    )
)

if !IP_COUNT! equ 0 (
    set MOBILE_IP=localhost
    echo [WARNING] No network IP detected
) else (
    echo [OK] Found !IP_COUNT! network interface(s)
    echo [OK] Mobile IP: !MOBILE_IP!
)
echo.

REM Step 5: Configure firewall
echo [5/7] Configuring firewall...
netsh advfirewall firewall show rule name="Kasa Games Port 3000" >nul 2>&1
if !errorlevel! neq 0 (
    netsh advfirewall firewall add rule name="Kasa Games Port 3000" dir=in action=allow protocol=TCP localport=3000 profile=private remoteip=localsubnet >nul 2>&1
    if !errorlevel! equ 0 (
        echo [OK] Firewall rule created
    ) else (
        echo [WARNING] Firewall rule creation failed (needs Administrator privileges)
        echo Run PowerShell as Administrator and enter:
        echo New-NetFirewallRule -DisplayName "Kasa Games Port 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Profile Private -RemoteAddress LocalSubnet -Action Allow
    )
) else (
    echo [OK] Firewall rule exists
)
echo.

REM Step 6: Create mobile access info file
echo [6/7] Creating mobile access info...
(
    echo KASA GAMES - MOBILE ACCESS INFORMATION
    echo ========================================
    echo.
    echo Generated: %date% %time%
    echo.
    echo COMPUTER ACCESS:
    echo   http://localhost:3000
    echo.
    echo MOBILE/TABLET ACCESS ^(Same WiFi^):
    echo   http://!MOBILE_IP!:3000
    echo.
    echo PAGES:
    echo   - Home: /index.html
    echo   - Bingo: /pages/bingo/index.html
    echo   - Speed Bingo: /pages/speed-bingo/index.html
    echo   - Spin Win: /pages/spinwin/index.html
    echo   - Kesh Kesh: /pages/kesh-kesh/index.html
    echo.
    echo MOBILE SETUP STEPS:
    echo   1. Connect mobile to same WiFi as this computer
    echo   2. Open browser on mobile
    echo   3. Type: http://!MOBILE_IP!:3000
    echo   4. Bookmark for easy access
    echo.
    echo TROUBLESHOOTING:
    echo   - Ensure both devices on same WiFi network
    echo   - Check Windows Firewall allows port 3000
    echo   - Try disabling VPN if connection fails
    echo.
) > MOBILE-ACCESS-INFO.txt
echo [OK] Created MOBILE-ACCESS-INFO.txt
echo.

REM Step 7: Start server
echo [7/7] Starting server...
echo.
color 0B
echo ========================================
echo    SERVER RUNNING - MOBILE READY!
echo ========================================
echo.
echo [COMPUTER ACCESS]
echo   http://localhost:3000
echo   http://127.0.0.1:3000
echo.

if not "!MOBILE_IP!"=="localhost" (
    color 0D
    echo [MOBILE/TABLET ACCESS - SAME WIFI]
    echo.
    echo   ┌─────────────────────────────────────┐
    echo   │                                     │
    echo   │   http://!MOBILE_IP!:3000           │
    echo   │                                     │
    echo   └─────────────────────────────────────┘
    echo.
    color 0E
    echo [MOBILE SETUP - 3 EASY STEPS]
    echo   1. Connect mobile to same WiFi
    echo   2. Open mobile browser
    echo   3. Go to: http://!MOBILE_IP!:3000
    echo.
    color 0A
    echo [ALL NETWORK IPs]
    for %%i in (!IP_LIST!) do (
        echo   - http://%%i:3000
    )
    echo.
)

color 0B
echo [GAME PAGES]
echo   - Bingo:       /pages/bingo/index.html
echo   - Speed Bingo: /pages/speed-bingo/index.html
echo   - Spin Win:    /pages/spinwin/index.html
echo   - Kesh Kesh:   /pages/kesh-kesh/index.html
echo.
echo [INFO]
echo   - Mobile access info saved to: MOBILE-ACCESS-INFO.txt
echo   - Multiplayer: Real-time sync across all devices
echo   - Press Ctrl+C to stop server
echo.
echo ========================================
color 0A

REM Start server
node server.js

REM Server stopped
color 0E
echo.
echo ========================================
echo    SERVER STOPPED
echo ========================================
echo.
pause
