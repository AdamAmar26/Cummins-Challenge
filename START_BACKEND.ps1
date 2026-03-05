# ============================================================
# START_BACKEND.ps1 — Start the Xtern-Cummins local backend
#
# Usage:  .\START_BACKEND.ps1   (from project root in any terminal)
#
# Starts FastAPI at http://localhost:8000
# The Vercel frontend will automatically connect to it.
# ============================================================

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$agentsDir = Join-Path $projectRoot "xtern-agents"

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  Xtern-Cummins — Local Backend Launcher" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

Set-Location $agentsDir

# Find Python — try system python first (has all packages installed)
$pythonCandidates = @(
    "C:\Users\Mian.Abdullah\AppData\Local\Python\pythoncore-3.11-64\python.exe",
    "python",
    "python3",
    "py"
)

$pythonExe = $null
foreach ($candidate in $pythonCandidates) {
    try {
        $result = & $candidate --version 2>&1
        if ($LASTEXITCODE -eq 0) {
            $pythonExe = $candidate
            Write-Host "[OK] Python: $result ($candidate)" -ForegroundColor Green
            break
        }
    } catch {}
}

if (-not $pythonExe) {
    Write-Host "[ERROR] Python not found. Install Python 3.11+ and run:" -ForegroundColor Red
    Write-Host "        pip install -r requirements.txt" -ForegroundColor Gray
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host ""
Write-Host "[INFO] Backend URL  : http://localhost:8000" -ForegroundColor White
Write-Host "[INFO] Supabase DB  : iferxttshbljsxrkedpk.supabase.co" -ForegroundColor White
Write-Host "[INFO] Fallback mode: DEMO_FALLBACK_MODE=true (no Ollama needed)" -ForegroundColor White
Write-Host ""
Write-Host "Starting... Press Ctrl+C to stop." -ForegroundColor Yellow
Write-Host ""

# Start the server
& $pythonExe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

Write-Host ""
Write-Host "Backend stopped." -ForegroundColor Yellow
Read-Host "Press Enter to close"
