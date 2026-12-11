param(
    [int]$BackendPort = 8000,
    [int]$FrontendPort = 5173
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

$BackendCmd = @"
Set-Location '$Root'
`$env:BACKEND_CORS_ORIGINS = 'http://localhost:$FrontendPort,http://127.0.0.1:$FrontendPort'
`$env:YOLO_OFFLINE = 'True'
`$env:YOLO_AUTOINSTALL = 'false'
.\.venv\Scripts\uvicorn.exe backend.app.main:app --host 127.0.0.1 --port $BackendPort
"@

$FrontendCmd = @"
Set-Location '$Root\frontend'
`$env:VITE_API_URL = 'http://127.0.0.1:$BackendPort'
npm run dev -- --host localhost --port $FrontendPort
"@

Start-Process powershell -ArgumentList "-NoExit", "-Command", $BackendCmd
Start-Process powershell -ArgumentList "-NoExit", "-Command", $FrontendCmd

Write-Host "Started FastAPI backend at http://127.0.0.1:$BackendPort and Vite frontend at http://localhost:$FrontendPort" -ForegroundColor Green
