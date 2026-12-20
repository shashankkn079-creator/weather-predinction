# Launches the Flask backend (0.0.0.0:5000) and React Vite frontend (host: true) in separate PowerShell windows.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$pythonCmd = if (Get-Command py -ErrorAction SilentlyContinue) { "py" } else { "python" }

$lanIp = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
    Select-Object -First 1 -ExpandProperty IPAddress)

Write-Host "Starting Flask backend on http://0.0.0.0:5000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; $pythonCmd app.py"

Write-Host "Starting React frontend on http://localhost:5173 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"

Write-Host "Website: http://localhost:5173" -ForegroundColor Green
Write-Host "Backend API: http://127.0.0.1:5000/api/health" -ForegroundColor DarkGray
if ($lanIp) {
    Write-Host "Phone (same Wi-Fi): http://${lanIp}:5173" -ForegroundColor Yellow
}

Start-Process "http://localhost:5173"
