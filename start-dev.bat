@echo off
TITLE JobVerify AI - Local Development Launcher
echo =========================================================
echo       JobVerify AI - Multi-Service Local Launcher
echo =========================================================
echo.
echo Starting ML Microservice on http://localhost:8000 ...
start "JobVerify ML Service (Port 8000)" cmd /k "cd ml-service && uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

timeout /t 2 /nobreak >nul

echo Starting Backend API Gateway on http://localhost:3001 ...
start "JobVerify Backend API (Port 3001)" cmd /k "cd backend && node index.js"

timeout /t 2 /nobreak >nul

echo Starting React + Vite Frontend on http://localhost:5173 ...
start "JobVerify Frontend (Port 5173)" cmd /k "cd frontend && npm run dev"

echo.
echo =========================================================
echo All services launched!
echo Web UI:      http://localhost:5173
echo Backend API: http://localhost:3001/health
echo ML Docs:     http://localhost:8000/docs
echo =========================================================
pause
