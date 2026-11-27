@echo off
rem Starts the accessible VIA build at http://localhost:4173 and opens it in
rem your default browser, which must be Chrome or Edge. Nothing is installed.
rem Close this window to stop it.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
