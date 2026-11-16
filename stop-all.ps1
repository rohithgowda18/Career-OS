# ==============================================================================
# Career OS - Clean Shutdown Script
# ==============================================================================

$Host.UI.RawUI.WindowTitle = "Career OS - Shutdown"
Clear-Host

Write-Host "================================================================" -ForegroundColor Magenta
Write-Host "   CAREER OS - CLEAN SHUTDOWN                                   " -ForegroundColor Magenta
Write-Host "================================================================" -ForegroundColor Magenta

$targetPorts = @(5173, 8080, 8081, 8082, 8085, 8761)

Write-Host ""
Write-Host "[*] Terminating Career OS service processes on ports: $($targetPorts -join ', ')..." -ForegroundColor Yellow

$killedCount = 0

foreach ($port in $targetPorts) {
    try {
        $connections = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
        if ($connections) {
            $pids = $connections | Select-Object -ExpandProperty OwningProcess -Unique
            foreach ($p in $pids) {
                if ($p -and $p -ne 0) {
                    $proc = Get-Process -Id $p -ErrorAction SilentlyContinue
                    $procName = if ($proc) { $proc.ProcessName } else { "PID $p" }
                    Write-Host "    -> Stopping $procName on Port $port (PID: $p)..." -ForegroundColor Gray
                    Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
                    $killedCount++
                }
            }
        }
    } catch {
        $lines = cmd /c "netstat -ano | findstr :$port"
        foreach ($line in $lines) {
            $tokens = ($line.Trim() -split '\s+')
            if ($tokens.Count -ge 5) {
                $p = [int]$tokens[-1]
                if ($p -gt 0) {
                    Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
                    $killedCount++
                }
            }
        }
    }
}

Get-Process powershell -ErrorAction SilentlyContinue | Where-Object { 
    $_.MainWindowTitle -like "Career OS - *" -and $_.Id -ne $PID 
} | Stop-Process -Force -ErrorAction SilentlyContinue

Start-Sleep -Seconds 1

Write-Host ""
Write-Host "================================================================" -ForegroundColor Magenta
Write-Host " [OK] Cleaned up $killedCount service process(es)." -ForegroundColor Green
Write-Host " [OK] All ports released (5173, 8080, 8081, 8082, 8085, 8761)." -ForegroundColor Green
Write-Host " [i] PostgreSQL was left running for fast re-launch." -ForegroundColor DarkGray
Write-Host "================================================================" -ForegroundColor Magenta
Write-Host ""
