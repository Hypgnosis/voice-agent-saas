@echo off
rem Double-click on the studio computer to render website photos in Google Flow.
rem Opens the Flow Chrome window, starts Flow Studio, then the render worker.
rem Keep this window open while clients build sites. Close it to stop rendering.
set FLOWMCP=%USERPROFILE%\flow-mcp
if not exist "%FLOWMCP%\dist\studio.js" (
  echo flow-mcp was not found at %FLOWMCP%
  pause
  exit /b 1
)
pushd "%FLOWMCP%"
node dist\login.js
start "Flow Studio" /min cmd /c node dist\studio.js
popd
timeout /t 5 /nobreak >nul
cd /d "%~dp0.."
node tools\flow-render-worker.mjs
pause
