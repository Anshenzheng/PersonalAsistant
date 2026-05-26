#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────────────────────
#  Personal AI Assistant – local startup helper
#  Usage:  bash start.sh
# ──────────────────────────────────────────────────────────────────────────────
set -e
cd "$(dirname "$0")"

echo "============================================="
echo "  AI 智能助理"
echo "============================================="
echo ""

echo "[1/4] Installing Python dependencies..."
pip install -r backend/requirements.txt --quiet

echo "[2/4] Starting backend  (http://localhost:8000) ..."
cd backend
uvicorn main:app --reload --port 8000 &
BACKEND_PID=$!
cd ..

echo "[3/4] Installing frontend dependencies..."
cd frontend
npm install --silent

echo "[4/4] Starting frontend (http://localhost:3000) ..."
npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "============================================="
echo "  Both services running!"
echo "  Backend  : http://localhost:8000"
echo "  Frontend : http://localhost:3000"
echo "  Press Ctrl+C to stop."
echo "============================================="

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait
