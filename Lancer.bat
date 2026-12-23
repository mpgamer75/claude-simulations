@echo off
rem Ouvre les simulations sur la carte graphique dediee (NVIDIA ou AMD)
title Simulations
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est necessaire : https://nodejs.org
  pause
  exit /b 1
)
node outils\lancer.js %*
if errorlevel 1 pause
