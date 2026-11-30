@echo off
title Stock Frontend Server
chcp 65001 >nul
set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d "%~dp0frontend"
echo Starting Frontend Server...
node node_modules\vite\bin\vite.js --host
echo.
echo Frontend server stopped. Press any key to close.
pause >nul