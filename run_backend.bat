@echo off
title Stock Backend Server
chcp 65001 >nul
set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d "%~dp0backend"
echo Starting Backend Server...
node server.js
echo.
echo Backend server stopped. Press any key to close.
pause >nul