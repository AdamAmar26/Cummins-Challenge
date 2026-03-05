# ============================================================
# START_BACKEND.ps1
# Run from project root: .\START_BACKEND.ps1
# Opens a new terminal window with the backend running.
# ============================================================

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$agentsDir   = Join-Path $projectRoot "xtern-agents"
$pythonExe   = "C:\Users\Mian.Abdullah\AppData\Local\Python\pythoncore-3.11-64\python.exe"

if (-not (Test-Path $pythonExe)) {
    $pythonExe = (Get-Command python -ErrorAction SilentlyContinue).Source
}

if (-not $pythonExe) {
    Write-Host "Python not found!" -ForegroundColor Red
    exit 1
}

$cmd = "Write-Host 'Starting Xtern-Cummins Backend...' -ForegroundColor Cyan; " +
       "Set-Location '$agentsDir'; " +
       "& '$pythonExe' -m uvicorn app.main:app --app-dir '$agentsDir' --host 0.0.0.0 --port 8000; " +
       "Read-Host 'Press Enter to close'"

Start-Process powershell -ArgumentList "-NoExit", "-Command", $cmd
Write-Host "Backend launched in new window at http://localhost:8000" -ForegroundColor Green
