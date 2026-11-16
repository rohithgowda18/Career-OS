# ==============================================================================
# Career OS - One-Click Full Stack Launcher
# ==============================================================================

$Host.UI.RawUI.WindowTitle = "Career OS - Orchestrator"
Clear-Host

Write-Host @"
================================================================
   ____                          ___  ____  
  / ___|__ _ _ __ ___  ___ _ __ / _ \/ ___| 
 | |   / _` | '__/ _ \/ _ \ '__| | | \___ \ 
 | |__| (_| | | |  __/  __/ |  | |_| |___) |
  \____\__,_|_|  \___|\___|_|   \___/|____/ 
                                           
  Full-Stack Autonomous Career Command Center
================================================================
"@ -ForegroundColor Cyan

# 1. Environment & Java Discovery
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptDir

$jdkPath = "C:\Program Files\Java\jdk-23"
if (-not $env:JAVA_HOME -or -not (Test-Path $env:JAVA_HOME)) {
    if (Test-Path $jdkPath) {
        $env:JAVA_HOME = $jdkPath
        $env:Path = "$jdkPath\bin;$env:Path"
        Write-Host "[i] Configured JAVA_HOME: $jdkPath" -ForegroundColor DarkGray
    }
}

# 2. Database Pre-flight Check (PostgreSQL)
Write-Host "`n[*] Step 1/7: Verifying Database..." -ForegroundColor Yellow
$pgData = "C:\Program Files\PostgreSQL\18\data"
$pgCtl = "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe"

function Test-PortOnline ($port) {
    try {
        $tcp = New-Object System.Net.Sockets.TcpClient
        $iar = $tcp.BeginConnect("127.0.0.1", $port, $null, $null)
        $wait = $iar.AsyncWaitHandle.WaitOne(400, $false)
        if ($wait) {
            $tcp.EndConnect($iar)
            $tcp.Close()
            return $true
        }
        $tcp.Close()
        return $false
    } catch {
        return $false
    }
}

if (-not (Test-PortOnline 5432)) {
    Write-Host "[!] PostgreSQL is not running on 5432. Starting..." -ForegroundColor Yellow
    if (Test-Path $pgCtl) {
        Start-Process -FilePath $pgCtl -ArgumentList "start -D `"$pgData`"" -WindowStyle Hidden
        Start-Sleep -Seconds 3
    } else {
        Start-Service postgresql-x64-18 -ErrorAction SilentlyContinue
    }
}

if (Test-PortOnline 5432) {
    Write-Host "[✓] PostgreSQL 18 is ONLINE (Port 5432)" -ForegroundColor Green
} else {
    Write-Host "[!] Warning: PostgreSQL not responding on 5432. Continuing..." -ForegroundColor DarkYellow
}

# Helper to launch background process in titled PowerShell window
function Start-CareerService ($name, $command, $dir) {
    $script = "
`$Host.UI.RawUI.WindowTitle = 'Career OS - $name'
cd '$dir'
if (Test-Path '$jdkPath') {
    `$env:JAVA_HOME = '$jdkPath'
    `$env:Path = '$jdkPath\bin;' + `$env:Path
}
Write-Host '=====================================================' -ForegroundColor Cyan
Write-Host ' Starting $name...' -ForegroundColor Cyan
Write-Host '=====================================================' -ForegroundColor Cyan
$command
"
    Start-Process powershell -ArgumentList "-NoExit", "-Command", $script -WindowStyle Minimized
}

# 3. Launch Services in Order
Write-Host "`n[*] Launching microservices suite..." -ForegroundColor Yellow

# Service Discovery (Eureka - 8761)
if (-not (Test-PortOnline 8761)) {
    Write-Host "    -> Spawning Service Discovery (Eureka:8761)..." -ForegroundColor Gray
    Start-CareerService "Service Discovery" "mvn spring-boot:run" "$scriptDir\apps\service-discovery"
} else {
    Write-Host "[✓] Service Discovery is already ONLINE (Port 8761)" -ForegroundColor Green
}

# AI Extraction Service (8082)
if (-not (Test-PortOnline 8082)) {
    Write-Host "    -> Spawning AI Extraction Service (Gemini:8082)..." -ForegroundColor Gray
    Start-CareerService "AI Extraction Service" "mvn spring-boot:run" "$scriptDir\apps\ai-extraction-service"
} else {
    Write-Host "[✓] AI Extraction Service is already ONLINE (Port 8082)" -ForegroundColor Green
}

# Core Backend (8085)
if (-not (Test-PortOnline 8085)) {
    Write-Host "    -> Spawning Core Backend (8085)..." -ForegroundColor Gray
    Start-CareerService "Core Backend" "mvn spring-boot:run" "$scriptDir\apps\backend"
} else {
    Write-Host "[✓] Core Backend is already ONLINE (Port 8085)" -ForegroundColor Green
}

# Auth Service (8081)
if (-not (Test-PortOnline 8081)) {
    Write-Host "    -> Spawning Auth Service (8081)..." -ForegroundColor Gray
    Start-CareerService "Auth Service" "mvn spring-boot:run" "$scriptDir\apps\auth-service"
} else {
    Write-Host "[✓] Auth Service is already ONLINE (Port 8081)" -ForegroundColor Green
}

# API Gateway (8080)
if (-not (Test-PortOnline 8080)) {
    Write-Host "    -> Spawning API Gateway (8080)..." -ForegroundColor Gray
    Start-CareerService "API Gateway" "mvn spring-boot:run" "$scriptDir\apps\api-gateway"
} else {
    Write-Host "[✓] API Gateway is already ONLINE (Port 8080)" -ForegroundColor Green
}

# Web Frontend (5173)
if (-not (Test-PortOnline 5173)) {
    Write-Host "    -> Spawning Web Client (Vite:5173)..." -ForegroundColor Gray
    Start-CareerService "Web Frontend" "npm run dev" "$scriptDir\apps\web"
} else {
    Write-Host "[✓] Web Frontend is already ONLINE (Port 5173)" -ForegroundColor Green
}

# 4. Wait for Health Check
Write-Host "`n[*] Waiting for services to initialize..." -ForegroundColor Yellow

$services = @(
    @{ Name = "PostgreSQL"; Port = 5432 },
    @{ Name = "Service Discovery"; Port = 8761 },
    @{ Name = "AI Extraction Service"; Port = 8082 },
    @{ Name = "Core Backend"; Port = 8085 },
    @{ Name = "Auth Service"; Port = 8081 },
    @{ Name = "API Gateway"; Port = 8080 },
    @{ Name = "Web Frontend"; Port = 5173 }
)

$timeout = 90
$elapsed = 0
$allUp = $false

while ($elapsed -lt $timeout -and -not $allUp) {
    $pending = 0
    foreach ($s in $services) {
        if (-not (Test-PortOnline $s.Port)) {
            $pending++
        }
    }
    if ($pending -eq 0) {
        $allUp = $true
        break
    }
    Write-Host -NoNewline "."
    Start-Sleep -Seconds 2
    $elapsed += 2
}
Write-Host ""

# 5. Display Status Grid
Write-Host "`n================================================================" -ForegroundColor Cyan
Write-Host "                  CAREER OS SERVICE STATUS                     " -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan

foreach ($s in $services) {
    $online = Test-PortOnline $s.Port
    if ($online) {
        Write-Host " [✓] $($s.Name.PadRight(24)) : ONLINE (Port $($s.Port))" -ForegroundColor Green
    } else {
        Write-Host " [!] $($s.Name.PadRight(24)) : STARTING / PORT $($s.Port)" -ForegroundColor Yellow
    }
}
Write-Host "================================================================" -ForegroundColor Cyan

# 6. Auto-Open Browser
Write-Host "`n[🚀] Opening Web App at http://localhost:5173 ..." -ForegroundColor Green
Start-Process "http://localhost:5173"

Write-Host "`n[i] All services are running! To stop everything cleanly, run: .\stop-all.bat`n" -ForegroundColor DarkGray

