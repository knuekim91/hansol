@echo off
setlocal
set "PYTHONIOENCODING=utf-8"
chcp 65001 >nul
cd /d "%~dp0"
python account-preview.py
pause
