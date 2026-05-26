@echo off
:: ──────────────────────────────────────────────────────────────────────────────
::  Personal AI Assistant – Windows startup helper
::  Usage:  start.bat
:: ──────────────────────────────────────────────────────────────────────────────

echo =============================================
echo   AI 智能助理 - 启动中...
echo =============================================
echo.

echo [1/4] 安装 Python 依赖...
pip install -r backend\requirements.txt --quiet

echo [2/4] 启动后端 (http://localhost:8000) ...
start /B cmd /c "cd /d %~dp0backend && uvicorn main:app --reload --port 8000"

echo [3/4] 安装前端依赖...
cd /d %~dp0frontend
call npm install --silent

echo [4/4] 启动前端 (http://localhost:3000) ...
call npm run dev

echo.
echo 服务已停止。
