@echo off
rem Serves the viewer on http://localhost:8317 and opens it in your browser.
rem Close this window to stop the server.
cd /d "%~dp0"
python serve.py 8317 --open
if errorlevel 1 pause
