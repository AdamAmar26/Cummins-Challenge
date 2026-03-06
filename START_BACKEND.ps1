# ============================================================
# START_BACKEND.ps1  —  Xtern-Cummins local backend
# Usage:  .\START_BACKEND.ps1  (from project root)
# Starts FastAPI at http://localhost:8000  (SQLite, no network DB)
# ============================================================

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$agentsDir   = Join-Path $projectRoot "xtern-agents"
$pythonExe   = (Get-Command python -ErrorAction SilentlyContinue).Source
if (-not $pythonExe) { $pythonExe = (Get-Command py -ErrorAction SilentlyContinue).Source }
if (-not $pythonExe) { Write-Host "Python not found! Install Python and ensure it is in PATH." -ForegroundColor Red; exit 1 }

# Kill old instance on port 8000
Get-NetTCPConnection -LocalPort 8000 -ErrorAction SilentlyContinue |
    ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
Start-Sleep 1

$cmd = "Write-Host '' ; " +
       "Write-Host '  Xtern-Cummins Backend  ' -ForegroundColor Cyan ; " +
       "Write-Host '  http://localhost:8000   ' -ForegroundColor Green ; " +
       "Write-Host '' ; " +
       "Set-Location '$agentsDir' ; " +
       "& '$pythonExe' -m uvicorn app.main:app --host 0.0.0.0 --port 8000 ; " +
       "Write-Host 'Backend stopped.' -ForegroundColor Yellow ; " +
       "Read-Host 'Press Enter to close'"

Start-Process powershell -ArgumentList "-NoExit", "-Command", $cmd
Write-Host "Backend launched in new window at http://localhost:8000" -ForegroundColor Green
