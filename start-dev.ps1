# JobVerify AI - PowerShell Dev Launcher
Write-Host "=========================================================" -ForegroundColor Cyan
Write-Host "      JobVerify AI - Multi-Service Local Launcher        " -ForegroundColor Cyan
Write-Host "=========================================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "Starting ML Microservice on http://localhost:8000 ..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd ml-service; uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

Start-Sleep -Seconds 2

Write-Host "Starting Backend API Gateway on http://localhost:3001 ..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend; node index.js"

Start-Sleep -Seconds 2

Write-Host "Starting React + Vite Frontend on http://localhost:5173 ..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd frontend; npm run dev"

Write-Host ""
Write-Host "=========================================================" -ForegroundColor Green
Write-Host "All services initiated!" -ForegroundColor Green
Write-Host "Frontend Web UI : http://localhost:5173" -ForegroundColor White
Write-Host "Backend API     : http://localhost:3001/health" -ForegroundColor White
Write-Host "FastAPI ML Docs : http://localhost:8000/docs" -ForegroundColor White
Write-Host "=========================================================" -ForegroundColor Green
