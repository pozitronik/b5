@echo off
setlocal
title Babylon 5 - Local simulation
cd /d "%~dp0"
if not exist "%~dp0start.py" (
    echo Extract the whole Babylon 5 ZIP into a new folder before launching.
    pause
    exit /b 1
)
python -u "%~dp0start.py"
if errorlevel 1 pause
