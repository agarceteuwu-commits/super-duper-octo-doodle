@echo off
cd /d "%~dp0"
cls
echo ========================================
echo   My AI Project - local web server
echo ========================================
echo.
echo Leave this window OPEN while you use the site.
echo In your browser open the URL printed below (usually http://localhost:3000).
echo.
echo To STOP the server: press Ctrl+C in this window.
echo ========================================
echo.
node server.js
echo.
echo Server has exited.
pause
