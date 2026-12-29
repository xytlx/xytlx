@echo off
setlocal
cd /d "%~dp0"
set "NODE_OPTIONS="
set "NODE_PATH="
set "RUNTIME=node"
if exist "%~dp0runtime\node.exe" set "RUNTIME=%~dp0runtime\node.exe"
"%RUNTIME%" server.mjs %*
if errorlevel 1 (
  echo Check Node.js 22+ or use the Windows x64 package.
  pause
)
