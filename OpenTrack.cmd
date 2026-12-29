@echo off
title Babylon 5 - OpenTrack receiver
powershell.exe -NoProfile -File "%~dp0tools\OpenTrack.ps1"
if errorlevel 1 pause
