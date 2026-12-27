# Starts and stops ATHAR on a Windows development machine.
#
#   launcher.ps1 start   the API on port 8010 and the web app on port 3010, each in its own window
#   launcher.ps1 stop    stops the two processes that "start" recorded, and nothing else
#
# It installs nothing: when something is missing it prints the command to run.

param([Parameter(Mandatory = $true)][ValidateSet("start", "stop")][string]$Action)

$ProgressPreference = "SilentlyContinue"

$root = Split-Path -Parent $PSScriptRoot
$python = Join-Path $root ".venv\Scripts\python.exe"
$apiFolder = Join-Path $root "apps\api"
$webFolder = Join-Path $root "apps\web"
$record = Join-Path $root ".athar-run.json"
$apiPort = 8010
$webPort = 3010

function Say([string]$text) {
    Write-Host "  $text"
}

function Stop-With([string[]]$lines) {
    foreach ($line in $lines) { Say $line }
    Write-Host ""
    exit 1
}

function Get-Listener([int]$port) {
    Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1
}

function Read-Record {
    if (-not (Test-Path $record)) { return $null }
    return Get-Content $record -Raw | ConvertFrom-Json
}

# Windows reuses process ids. A recorded id is ours only while it still names the process
# that was started, which the start time settles.
function Get-Recorded($entry) {
    if ($null -eq $entry) { return $null }
    $process = Get-Process -Id $entry.pid -ErrorAction SilentlyContinue
    if ($null -eq $process) { return $null }
    if ($process.StartTime.ToFileTimeUtc() -ne $entry.started) { return $null }
    return $process
}

# Each server runs under a command window that stays open if the server stops, so its
# last lines can be read. The window working means the server under it is still there.
function Test-Working($window) {
    if ($window.HasExited) { return $false }
    $filter = "ParentProcessId = $($window.Id) AND Name <> 'conhost.exe'"
    return @(Get-CimInstance Win32_Process -Filter $filter -ErrorAction SilentlyContinue).Count -gt 0
}

function Wait-Ready([string]$url, $window, [int]$seconds) {
    $deadline = (Get-Date).AddSeconds($seconds)
    while ((Get-Date) -lt $deadline) {
        if (-not (Test-Working $window)) { return $false }
        try {
            $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5
            if ($response.StatusCode -eq 200) { return $true }
        }
        catch { }
        Start-Sleep -Milliseconds 800
    }
    return $false
}

function Start-Window([string]$title, [string]$command, [string]$folder) {
    $arguments = "/k", "title $title && $command"
    return Start-Process -FilePath "cmd.exe" -ArgumentList $arguments -WorkingDirectory $folder -WindowStyle Minimized -PassThru
}

function Start-Athar {
    Write-Host ""
    Say "ATHAR - starting on this machine"
    Write-Host ""

    if (-not (Test-Path $python)) {
        Stop-With @(
            "The Python environment is missing. From the repository folder, run:",
            "    python -m venv .venv",
            "    .venv\Scripts\python -m pip install -r apps\api\requirements.txt"
        )
    }
    & $python -c "import fastapi, sqlalchemy, alembic, av" 2>$null
    if ($LASTEXITCODE -ne 0) {
        Stop-With @(
            "The API's packages are not installed. From the repository folder, run:",
            "    .venv\Scripts\python -m pip install -r apps\api\requirements.txt"
        )
    }
    if ($null -eq (Get-Command node -ErrorAction SilentlyContinue)) {
        Stop-With @("Node.js is not installed. Version 20.9 or later is needed: https://nodejs.org")
    }
    # being there is not enough: after an update, the packages may be older than the code
    Push-Location $webFolder
    & npm.cmd ls --depth=0 --loglevel=silent | Out-Null
    $fitting = $LASTEXITCODE -eq 0
    Pop-Location
    if (-not $fitting) {
        Stop-With @(
            "The web app's packages are missing, or older than the code. Run:",
            "    cd apps\web",
            "    npm ci"
        )
    }

    $running = Read-Record
    if ($null -ne $running) {
        if (($null -ne (Get-Recorded $running.api)) -or ($null -ne (Get-Recorded $running.web))) {
            Say "ATHAR is already running: http://localhost:$webPort"
            Say "Stop-ATHAR.bat stops it."
            Write-Host ""
            exit 0
        }
        Remove-Item $record
    }

    foreach ($port in $apiPort, $webPort) {
        $listener = Get-Listener $port
        if ($null -ne $listener) {
            $owner = Get-Process -Id $listener.OwningProcess -ErrorAction SilentlyContinue
            Stop-With @(
                "Port $port is in use by $($owner.ProcessName) (process $($listener.OwningProcess)).",
                "ATHAR needs ports $apiPort and $webPort. Close that program, then start again."
            )
        }
    }

    $api = Start-Window "ATHAR API" "`"$python`" -m uvicorn app.main:app --host 127.0.0.1 --port $apiPort" $apiFolder
    $web = Start-Window "ATHAR web" "npm run dev" $webFolder
    @{
        api = @{ pid = $api.Id; started = $api.StartTime.ToFileTimeUtc() }
        web = @{ pid = $web.Id; started = $web.StartTime.ToFileTimeUtc() }
    } | ConvertTo-Json | Set-Content -Path $record -Encoding ASCII

    Say "Two windows opened, minimised: ATHAR API and ATHAR web."
    Say "Waiting for the API. The first start prepares the database and the lessons."
    if (-not (Wait-Ready "http://127.0.0.1:$apiPort/api/v1/health" $api 180)) {
        Stop-With @("The API did not answer. Its window (ATHAR API) shows why.", "Stop-ATHAR.bat closes both windows.")
    }
    Say "Waiting for the web app."
    if (-not (Wait-Ready "http://127.0.0.1:$webPort/login" $web 180)) {
        Stop-With @("The web app did not answer. Its window (ATHAR web) shows why.", "Stop-ATHAR.bat closes both windows.")
    }

    Write-Host ""
    Say "ATHAR is running."
    Say "    Web app    http://localhost:$webPort"
    Say "    API        http://127.0.0.1:$apiPort/api/v1/health"
    Say "    API docs   http://127.0.0.1:$apiPort/docs"

    # The list comes from the application, so it cannot drift from the accounts that exist.
    $listing = "from app.core.config import get_settings; from app.services.content import DEMO_ACCOUNTS; " +
        "[print(f'    {roles[0]:<9} {email:<26} {password}') for email, password, _, roles in DEMO_ACCOUNTS if get_settings().seed_demo_accounts]"
    Push-Location $apiFolder
    $accounts = & $python -c $listing 2>$null
    Pop-Location
    if ($accounts) {
        Write-Host ""
        Say "Demo accounts, for development only:"
        foreach ($line in $accounts) { Say $line }
    }
    Write-Host ""
    Say "Stop-ATHAR.bat stops both."
    Write-Host ""
}

function Stop-Athar {
    Write-Host ""
    $running = Read-Record
    if ($null -eq $running) {
        Say "Start-ATHAR.bat has nothing recorded as running."
        Write-Host ""
        exit 0
    }
    foreach ($name in "web", "api") {
        $window = Get-Recorded $running.$name
        if ($null -eq $window) {
            Say "The $name window was already closed."
            continue
        }
        & taskkill.exe /PID $window.Id /T /F | Out-Null
        Say "Stopped the $name process and everything it started."
    }
    Remove-Item $record
    Write-Host ""
}

if ($Action -eq "start") { Start-Athar } else { Stop-Athar }
