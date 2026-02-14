<#
.SYNOPSIS
    APGMS Doctor — Diagnostic & Remediation Tool for APGMS Desktop App

.DESCRIPTION
    Scans the system for APGMS-related processes, locked files, bound ports,
    stale PID files, orphan subprocesses, and database daemons. Produces a
    structured report and optionally kills offending processes.

    Designed to run BEFORE install/upgrade/uninstall to ensure a clean state,
    or as a standalone diagnostic when the app misbehaves.

    Requires no external modules — uses only built-in PowerShell 5.1+ cmdlets
    and .NET Framework classes.

.PARAMETER Mode
    auto        — Kill all detected processes without prompting (for CI/installer)
    interactive — Show report and prompt before each action (default)
    dryrun      — Scan and report only, never kill anything

.PARAMETER LogDir
    Directory for log and report files. Defaults to %TEMP%\apgms-doctor\

.PARAMETER InstallDir
    APGMS install directory. Auto-detected if not specified.

.PARAMETER UserDataDir
    APGMS user data directory. Auto-detected if not specified.

.PARAMETER JsonReport
    Path to write JSON report. Defaults to <LogDir>\report.json

.EXAMPLE
    # Interactive mode (default) — scan and prompt
    .\apgms-doctor.ps1

.EXAMPLE
    # Dry run — scan only, no kills
    .\apgms-doctor.ps1 -Mode dryrun

.EXAMPLE
    # Auto mode — kill everything, no prompts (for installer pre-hook)
    .\apgms-doctor.ps1 -Mode auto

.EXAMPLE
    # Custom paths
    .\apgms-doctor.ps1 -InstallDir "D:\Apps\APGMS" -Mode interactive
#>

[CmdletBinding()]
param(
    [ValidateSet('auto', 'interactive', 'dryrun')]
    [string]$Mode = 'interactive',

    [string]$LogDir = (Join-Path $env:TEMP 'apgms-doctor'),

    [string]$InstallDir = '',

    [string]$UserDataDir = '',

    [string]$JsonReport = ''
)

# ---------------------------------------------------------------------------
# Strict mode
# ---------------------------------------------------------------------------
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Continue'

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------
$APGMS_PORTS = @(5499, 3210)
$APGMS_PROCESS_PATTERNS = @(
    'APGMS*',
    'postgres',
    'pg_ctl',
    'initdb'
)
# node.exe is only flagged if it has a connection to an APGMS port or its
# command line references the APGMS install/data directory. This avoids
# killing unrelated Node processes (VS Code, other dev tools).
$NODE_PROCESS_NAME = 'node'

$APP_NAME = 'APGMS'
$PID_FILE_NAME = 'apgms.pid'

# ---------------------------------------------------------------------------
# Auto-detect paths
# ---------------------------------------------------------------------------
if (-not $InstallDir) {
    $candidate = Join-Path $env:LOCALAPPDATA "Programs\$APP_NAME"
    if (Test-Path $candidate) {
        $InstallDir = $candidate
    } else {
        # Try common locations
        $candidates = @(
            (Join-Path $env:ProgramFiles $APP_NAME),
            (Join-Path ${env:ProgramFiles(x86)} $APP_NAME)
        )
        foreach ($c in $candidates) {
            if ($c -and (Test-Path $c)) {
                $InstallDir = $c
                break
            }
        }
    }
}

if (-not $UserDataDir) {
    $candidate = Join-Path $env:APPDATA 'apgms-desktop'
    if (Test-Path $candidate) {
        $UserDataDir = $candidate
    }
}

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
if (-not (Test-Path $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
}

$logFile = Join-Path $LogDir ("apgms-doctor_{0}.log" -f (Get-Date -Format 'yyyyMMdd_HHmmss'))
if (-not $JsonReport) {
    $JsonReport = Join-Path $LogDir 'report.json'
}

function Write-Log {
    param([string]$Level, [string]$Message)
    $ts = Get-Date -Format 'yyyy-MM-dd HH:mm:ss.fff'
    $line = "[$ts] [$Level] $Message"
    Add-Content -Path $logFile -Value $line -Encoding UTF8
    switch ($Level) {
        'ERROR' { Write-Host $line -ForegroundColor Red }
        'WARN'  { Write-Host $line -ForegroundColor Yellow }
        'OK'    { Write-Host $line -ForegroundColor Green }
        'KILL'  { Write-Host $line -ForegroundColor Magenta }
        'INFO'  { Write-Host $line -ForegroundColor Cyan }
        default { Write-Host $line }
    }
}

# ---------------------------------------------------------------------------
# Report accumulator
# ---------------------------------------------------------------------------
$report = @{
    timestamp    = (Get-Date -Format 'o')
    mode         = $Mode
    installDir   = $InstallDir
    userDataDir  = $UserDataDir
    system       = @{
        hostname = $env:COMPUTERNAME
        user     = $env:USERNAME
        os       = (Get-CimInstance Win32_OperatingSystem).Caption
        psVersion = $PSVersionTable.PSVersion.ToString()
    }
    findings     = @()
    portStatus   = @()
    pidFile      = $null
    actions      = @()
    summary      = @{
        totalFindings   = 0
        processesKilled = 0
        portsFreed      = 0
        errors          = 0
    }
}

function Add-Finding {
    param(
        [string]$Category,     # process | port | pidfile | lockfile | handle
        [string]$Severity,     # critical | warning | info
        [string]$Description,
        [hashtable]$Details = @{}
    )
    $finding = @{
        id          = $report.findings.Count + 1
        category    = $Category
        severity    = $Severity
        description = $Description
        details     = $Details
    }
    $report.findings += $finding
    $report.summary.totalFindings++

    $color = switch ($Severity) {
        'critical' { 'Red' }
        'warning'  { 'Yellow' }
        default    { 'Gray' }
    }
    Write-Host ("  [{0}] [{1}] {2}" -f $finding.id, $Severity.ToUpper(), $Description) -ForegroundColor $color
}

function Add-Action {
    param([string]$Action, [string]$Target, [string]$Result)
    $report.actions += @{
        timestamp = (Get-Date -Format 'o')
        action    = $Action
        target    = $Target
        result    = $Result
    }
}

# ---------------------------------------------------------------------------
# Detection: APGMS-related processes
# ---------------------------------------------------------------------------
function Find-ApgmsProcesses {
    Write-Log 'INFO' '--- Scanning for APGMS-related processes ---'

    $found = @()

    # Phase 1: Match by process name patterns
    foreach ($pattern in $APGMS_PROCESS_PATTERNS) {
        $procs = Get-Process -Name $pattern -ErrorAction SilentlyContinue
        foreach ($p in $procs) {
            if ($p.Id -eq $PID) { continue } # Don't flag ourselves
            $found += [PSCustomObject]@{
                PID         = $p.Id
                Name        = $p.ProcessName
                Path        = try { $p.Path } catch { '(access denied)' }
                StartTime   = try { $p.StartTime } catch { $null }
                MatchReason = "Process name matches pattern '$pattern'"
                Category    = 'app-process'
                ParentPID   = $null
                CommandLine = $null
            }
        }
    }

    # Phase 2: Find node.exe processes connected to APGMS ports
    $nodeProcs = Get-Process -Name $NODE_PROCESS_NAME -ErrorAction SilentlyContinue
    foreach ($p in $nodeProcs) {
        if ($p.Id -eq $PID) { continue }

        $isApgmsNode = $false
        $reason = ''

        # Check if this node.exe has connections to APGMS ports
        $connections = Get-NetTCPConnection -OwningProcess $p.Id -ErrorAction SilentlyContinue
        foreach ($conn in $connections) {
            if ($conn.LocalPort -in $APGMS_PORTS -or $conn.RemotePort -in $APGMS_PORTS) {
                $isApgmsNode = $true
                $reason = "node.exe (PID=$($p.Id)) connected to APGMS port $($conn.LocalPort)"
                break
            }
        }

        # Check command line for APGMS paths
        if (-not $isApgmsNode) {
            try {
                $wmiProc = Get-CimInstance Win32_Process -Filter "ProcessId = $($p.Id)" -ErrorAction SilentlyContinue
                if ($wmiProc -and $wmiProc.CommandLine) {
                    $cl = $wmiProc.CommandLine
                    if ($cl -match 'apgms|APGMS|clearcompliance|api-gateway|server\.bundle') {
                        $isApgmsNode = $true
                        $reason = "node.exe command line references APGMS: $cl"
                    }
                }
            } catch {
                # WMI access denied — skip
            }
        }

        if ($isApgmsNode) {
            $found += [PSCustomObject]@{
                PID         = $p.Id
                Name        = $p.ProcessName
                Path        = try { $p.Path } catch { '(access denied)' }
                StartTime   = try { $p.StartTime } catch { $null }
                MatchReason = $reason
                Category    = 'node-child'
                ParentPID   = $null
                CommandLine = try { (Get-CimInstance Win32_Process -Filter "ProcessId = $($p.Id)").CommandLine } catch { $null }
            }
        }
    }

    # Phase 3: Resolve parent PIDs for all found processes
    foreach ($proc in $found) {
        try {
            $wmi = Get-CimInstance Win32_Process -Filter "ProcessId = $($proc.PID)" -ErrorAction SilentlyContinue
            if ($wmi) {
                $proc.ParentPID = $wmi.ParentProcessId
                if (-not $proc.CommandLine) {
                    $proc.CommandLine = $wmi.CommandLine
                }
            }
        } catch {
            # Skip
        }
    }

    # Deduplicate by PID
    $unique = @{}
    foreach ($proc in $found) {
        if (-not $unique.ContainsKey($proc.PID)) {
            $unique[$proc.PID] = $proc
        }
    }

    $results = $unique.Values | Sort-Object PID
    Write-Log 'INFO' "Found $($results.Count) APGMS-related process(es)"
    return $results
}

# ---------------------------------------------------------------------------
# Detection: Port usage
# ---------------------------------------------------------------------------
function Find-PortUsage {
    Write-Log 'INFO' '--- Scanning APGMS ports ---'

    $results = @()

    foreach ($port in $APGMS_PORTS) {
        $listeners = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue

        if ($listeners) {
            foreach ($listener in $listeners) {
                $ownerProc = Get-Process -Id $listener.OwningProcess -ErrorAction SilentlyContinue
                $entry = @{
                    port        = $port
                    pid         = $listener.OwningProcess
                    processName = if ($ownerProc) { $ownerProc.ProcessName } else { '(unknown)' }
                    processPath = if ($ownerProc) { try { $ownerProc.Path } catch { '(access denied)' } } else { '(unknown)' }
                    state       = 'LISTENING'
                    service     = switch ($port) {
                        5499 { 'Embedded PostgreSQL' }
                        3210 { 'API Server (Fastify)' }
                        default { 'Unknown' }
                    }
                }
                $results += $entry
                $report.portStatus += $entry

                Add-Finding -Category 'port' -Severity 'critical' `
                    -Description "Port $port ($($entry.service)) is bound by $($entry.processName) (PID=$($entry.pid))" `
                    -Details $entry
            }
        } else {
            $freeEntry = @{ port = $port; state = 'FREE'; service = switch ($port) { 5499 { 'Embedded PostgreSQL' }; 3210 { 'API Server' }; default { 'Unknown' } } }
            $report.portStatus += $freeEntry
            Write-Log 'OK' "Port $port ($($freeEntry.service)) is free"
        }
    }

    return $results
}

# ---------------------------------------------------------------------------
# Detection: PID file
# ---------------------------------------------------------------------------
function Find-PidFile {
    Write-Log 'INFO' '--- Checking PID file ---'

    if (-not $UserDataDir) {
        Write-Log 'WARN' 'User data directory not found — skipping PID file check'
        return $null
    }

    $pidPath = Join-Path $UserDataDir $PID_FILE_NAME

    if (-not (Test-Path $pidPath)) {
        Write-Log 'OK' "No PID file found at $pidPath"
        return $null
    }

    try {
        $raw = Get-Content $pidPath -Raw -Encoding UTF8
        $pidData = $raw | ConvertFrom-Json

        $report.pidFile = @{
            path      = $pidPath
            mainPid   = $pidData.main
            startedAt = $pidData.startedAt
            children  = @()
        }

        # Check if main process is alive
        $mainAlive = $false
        try {
            $mainProc = Get-Process -Id $pidData.main -ErrorAction SilentlyContinue
            $mainAlive = ($null -ne $mainProc)
        } catch { }

        if ($mainAlive) {
            Add-Finding -Category 'pidfile' -Severity 'critical' `
                -Description "PID file references live main process (PID=$($pidData.main), started=$($pidData.startedAt))" `
                -Details @{ pid = $pidData.main; startedAt = $pidData.startedAt; alive = $true }
        } else {
            Add-Finding -Category 'pidfile' -Severity 'warning' `
                -Description "Stale PID file — main process (PID=$($pidData.main)) is dead" `
                -Details @{ pid = $pidData.main; startedAt = $pidData.startedAt; alive = $false }
        }

        # Check children
        if ($pidData.children) {
            foreach ($child in $pidData.children) {
                $childAlive = $false
                try {
                    $childProc = Get-Process -Id $child.pid -ErrorAction SilentlyContinue
                    $childAlive = ($null -ne $childProc)
                } catch { }

                $childEntry = @{
                    name  = $child.name
                    pid   = $child.pid
                    alive = $childAlive
                }
                $report.pidFile.children += $childEntry

                if ($childAlive) {
                    Add-Finding -Category 'pidfile' -Severity 'critical' `
                        -Description "PID file child '$($child.name)' (PID=$($child.pid)) is still alive" `
                        -Details $childEntry
                }
            }
        }

        return $pidData
    } catch {
        Add-Finding -Category 'pidfile' -Severity 'warning' `
            -Description "PID file exists but is corrupted: $pidPath" `
            -Details @{ path = $pidPath; error = $_.Exception.Message }
        return $null
    }
}

# ---------------------------------------------------------------------------
# Detection: Lock files
# ---------------------------------------------------------------------------
function Find-LockFiles {
    Write-Log 'INFO' '--- Checking for lock files ---'

    $lockPatterns = @('*.lock', '*.pid', 'postmaster.pid', 'SingletonLock', 'SingletonSocket', 'SingletonCookie')
    $dirsToCheck = @()

    if ($UserDataDir -and (Test-Path $UserDataDir)) {
        $dirsToCheck += $UserDataDir
        $pgDataDir = Join-Path $UserDataDir 'pgdata'
        if (Test-Path $pgDataDir) { $dirsToCheck += $pgDataDir }
    }
    if ($InstallDir -and (Test-Path $InstallDir)) {
        $dirsToCheck += $InstallDir
    }

    foreach ($dir in $dirsToCheck) {
        foreach ($pattern in $lockPatterns) {
            $files = Get-ChildItem -Path $dir -Filter $pattern -Recurse -ErrorAction SilentlyContinue -Depth 3
            foreach ($f in $files) {
                $severity = if ($f.Name -eq 'postmaster.pid') { 'critical' } else { 'warning' }
                $desc = switch ($f.Name) {
                    'postmaster.pid'  { "PostgreSQL postmaster PID file (database may be running)" }
                    'SingletonLock'   { "Electron singleton lock (another instance may hold it)" }
                    'SingletonSocket' { "Electron singleton socket" }
                    'SingletonCookie' { "Electron singleton cookie" }
                    default           { "Lock file: $($f.Name)" }
                }

                $details = @{
                    path         = $f.FullName
                    size         = $f.Length
                    lastModified = $f.LastWriteTime.ToString('o')
                }

                # For postmaster.pid, try to read the PID inside
                if ($f.Name -eq 'postmaster.pid') {
                    try {
                        $lines = Get-Content $f.FullName -ErrorAction SilentlyContinue
                        if ($lines -and $lines.Count -gt 0) {
                            $pgPid = [int]$lines[0]
                            $details['pgPid'] = $pgPid
                            $pgAlive = $null -ne (Get-Process -Id $pgPid -ErrorAction SilentlyContinue)
                            $details['pgAlive'] = $pgAlive
                            if ($pgAlive) {
                                $desc += " — postgres PID=$pgPid is ALIVE"
                                $severity = 'critical'
                            } else {
                                $desc += " — postgres PID=$pgPid is DEAD (stale file)"
                            }
                        }
                    } catch { }
                }

                Add-Finding -Category 'lockfile' -Severity $severity -Description $desc -Details $details
            }
        }
    }
}

# ---------------------------------------------------------------------------
# Detection: Parent/child chain builder
# ---------------------------------------------------------------------------
function Build-ProcessTree {
    param([array]$Processes)

    Write-Log 'INFO' '--- Building process tree ---'

    if ($Processes.Count -eq 0) { return }

    $pidSet = @{}
    foreach ($p in $Processes) { $pidSet[$p.PID] = $p }

    Write-Host ''
    Write-Host '  Process Tree:' -ForegroundColor White
    Write-Host '  =============' -ForegroundColor White

    foreach ($p in $Processes) {
        $indent = '  '
        $parentInfo = ''

        if ($p.ParentPID) {
            $parentProc = Get-Process -Id $p.ParentPID -ErrorAction SilentlyContinue
            $parentName = if ($parentProc) { $parentProc.ProcessName } else { '(dead)' }
            $parentInfo = " [parent: $parentName (PID=$($p.ParentPID))]"

            if ($pidSet.ContainsKey($p.ParentPID)) {
                $indent = '    '
            }
        }

        $startStr = if ($p.StartTime) { $p.StartTime.ToString('HH:mm:ss') } else { '??' }
        Write-Host ("{0}PID={1,-6} {2,-20} started={3} {4}" -f $indent, $p.PID, $p.Name, $startStr, $p.MatchReason) -ForegroundColor White
        if ($parentInfo) {
            Write-Host ("{0}  {1}" -f $indent, $parentInfo) -ForegroundColor DarkGray
        }

        Add-Finding -Category 'process' -Severity 'critical' `
            -Description "$($p.Name) (PID=$($p.PID)) — $($p.MatchReason)" `
            -Details @{
                pid         = $p.PID
                name        = $p.Name
                path        = $p.Path
                startTime   = if ($p.StartTime) { $p.StartTime.ToString('o') } else { $null }
                parentPid   = $p.ParentPID
                commandLine = $p.CommandLine
                category    = $p.Category
            }
    }

    Write-Host ''
}

# ---------------------------------------------------------------------------
# Remediation: Kill processes
# ---------------------------------------------------------------------------
function Invoke-Kill {
    param(
        [array]$Processes,
        [array]$PortEntries
    )

    if ($Processes.Count -eq 0 -and $PortEntries.Count -eq 0) {
        Write-Log 'OK' 'Nothing to kill — system is clean'
        return
    }

    if ($Mode -eq 'dryrun') {
        Write-Log 'INFO' "DRY RUN — would kill $($Processes.Count) process(es)"
        Add-Action -Action 'dryrun' -Target 'all' -Result 'skipped'
        return
    }

    $toKill = @()

    if ($Mode -eq 'interactive') {
        Write-Host ''
        Write-Host '  ===========================================' -ForegroundColor Yellow
        Write-Host '  REMEDIATION OPTIONS' -ForegroundColor Yellow
        Write-Host '  ===========================================' -ForegroundColor Yellow
        Write-Host ''
        Write-Host '  [A] Kill ALL detected processes' -ForegroundColor White
        Write-Host '  [S] Select individually' -ForegroundColor White
        Write-Host '  [N] Do nothing (exit)' -ForegroundColor White
        Write-Host ''

        $choice = Read-Host '  Choice [A/S/N]'

        switch ($choice.ToUpper()) {
            'A' {
                $toKill = $Processes
            }
            'S' {
                foreach ($p in $Processes) {
                    $desc = "$($p.Name) (PID=$($p.PID)) — $($p.MatchReason)"
                    $answer = Read-Host "  Kill $desc ? [Y/N]"
                    if ($answer -eq 'Y' -or $answer -eq 'y') {
                        $toKill += $p
                    }
                }
            }
            'N' {
                Write-Log 'INFO' 'User chose to do nothing'
                Add-Action -Action 'skip' -Target 'all' -Result 'user-cancelled'
                return
            }
            default {
                Write-Log 'WARN' "Unknown choice '$choice' — aborting"
                return
            }
        }
    } elseif ($Mode -eq 'auto') {
        $toKill = $Processes
    }

    # Execute kills
    foreach ($p in $toKill) {
        Write-Log 'KILL' "Killing $($p.Name) (PID=$($p.PID))..."

        try {
            # Phase 1: Graceful (taskkill without /F)
            $result = & taskkill /T /PID $p.PID 2>&1
            Start-Sleep -Seconds 1

            # Check if still alive
            $stillAlive = $null -ne (Get-Process -Id $p.PID -ErrorAction SilentlyContinue)

            if ($stillAlive) {
                # Phase 2: Force kill
                Write-Log 'KILL' "  Force killing PID=$($p.PID) (survived graceful)..."
                $result = & taskkill /F /T /PID $p.PID 2>&1
                Start-Sleep -Milliseconds 500

                $stillAlive = $null -ne (Get-Process -Id $p.PID -ErrorAction SilentlyContinue)
            }

            if ($stillAlive) {
                Write-Log 'ERROR' "  FAILED to kill PID=$($p.PID)"
                Add-Action -Action 'kill' -Target "PID=$($p.PID) ($($p.Name))" -Result 'FAILED'
                $report.summary.errors++
            } else {
                Write-Log 'OK' "  Killed PID=$($p.PID)"
                Add-Action -Action 'kill' -Target "PID=$($p.PID) ($($p.Name))" -Result 'SUCCESS'
                $report.summary.processesKilled++
            }
        } catch {
            Write-Log 'ERROR' "  Exception killing PID=$($p.PID): $($_.Exception.Message)"
            Add-Action -Action 'kill' -Target "PID=$($p.PID) ($($p.Name))" -Result "ERROR: $($_.Exception.Message)"
            $report.summary.errors++
        }
    }

    # Kill by port (for processes not in our process list — e.g. postgres started by pg_ctl)
    foreach ($portEntry in $PortEntries) {
        $alreadyKilled = $toKill | Where-Object { $_.PID -eq $portEntry.pid }
        if ($alreadyKilled) { continue }

        # Check if still listening
        $stillListening = Get-NetTCPConnection -LocalPort $portEntry.port -State Listen -ErrorAction SilentlyContinue
        if (-not $stillListening) { continue }

        Write-Log 'KILL' "Killing port $($portEntry.port) owner: $($portEntry.processName) (PID=$($portEntry.pid))..."
        try {
            Stop-Process -Id $portEntry.pid -Force -ErrorAction Stop
            Start-Sleep -Milliseconds 500
            Write-Log 'OK' "  Killed port $($portEntry.port) owner"
            Add-Action -Action 'kill-port-owner' -Target "Port=$($portEntry.port) PID=$($portEntry.pid)" -Result 'SUCCESS'
            $report.summary.portsFreed++
        } catch {
            Write-Log 'ERROR' "  Failed to kill port $($portEntry.port) owner: $($_.Exception.Message)"
            Add-Action -Action 'kill-port-owner' -Target "Port=$($portEntry.port) PID=$($portEntry.pid)" -Result "ERROR: $($_.Exception.Message)"
            $report.summary.errors++
        }
    }

    # Post-kill verification
    Write-Host ''
    Write-Log 'INFO' '--- Post-kill verification ---'
    Start-Sleep -Seconds 2

    $survivorCount = 0
    foreach ($p in $toKill) {
        $alive = $null -ne (Get-Process -Id $p.PID -ErrorAction SilentlyContinue)
        if ($alive) {
            Write-Log 'ERROR' "  SURVIVOR: $($p.Name) (PID=$($p.PID)) is still alive!"
            $survivorCount++
        }
    }

    foreach ($port in $APGMS_PORTS) {
        $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
        if ($listener) {
            Write-Log 'ERROR' "  Port $port is still bound (PID=$($listener.OwningProcess))"
            $survivorCount++
        } else {
            Write-Log 'OK' "  Port $port is free"
        }
    }

    if ($survivorCount -eq 0) {
        Write-Log 'OK' 'Post-kill verification: ALL CLEAR'
    } else {
        Write-Log 'ERROR' "Post-kill verification: $survivorCount survivor(s) remain"
    }
}

# ---------------------------------------------------------------------------
# Stale PID file cleanup
# ---------------------------------------------------------------------------
function Remove-StalePidFile {
    if (-not $UserDataDir) { return }

    $pidPath = Join-Path $UserDataDir $PID_FILE_NAME
    if (-not (Test-Path $pidPath)) { return }

    try {
        $raw = Get-Content $pidPath -Raw -Encoding UTF8
        $pidData = $raw | ConvertFrom-Json
        $mainAlive = $null -ne (Get-Process -Id $pidData.main -ErrorAction SilentlyContinue)

        if (-not $mainAlive) {
            if ($Mode -eq 'dryrun') {
                Write-Log 'INFO' "DRY RUN — would remove stale PID file: $pidPath"
            } elseif ($Mode -eq 'auto') {
                Remove-Item $pidPath -Force
                Write-Log 'OK' "Removed stale PID file: $pidPath"
                Add-Action -Action 'remove-pidfile' -Target $pidPath -Result 'SUCCESS'
            } elseif ($Mode -eq 'interactive') {
                $answer = Read-Host "  Remove stale PID file $pidPath ? [Y/N]"
                if ($answer -eq 'Y' -or $answer -eq 'y') {
                    Remove-Item $pidPath -Force
                    Write-Log 'OK' "Removed stale PID file: $pidPath"
                    Add-Action -Action 'remove-pidfile' -Target $pidPath -Result 'SUCCESS'
                }
            }
        }
    } catch {
        Write-Log 'WARN' "Could not process PID file: $($_.Exception.Message)"
    }
}

# ---------------------------------------------------------------------------
# Human-readable summary
# ---------------------------------------------------------------------------
function Show-Summary {
    Write-Host ''
    Write-Host '  ===========================================' -ForegroundColor Cyan
    Write-Host '  APGMS DOCTOR — SUMMARY' -ForegroundColor Cyan
    Write-Host '  ===========================================' -ForegroundColor Cyan
    Write-Host ''
    Write-Host ("  Mode:              {0}" -f $Mode) -ForegroundColor White
    Write-Host ("  Install Dir:       {0}" -f $(if ($InstallDir) { $InstallDir } else { '(not found)' })) -ForegroundColor White
    Write-Host ("  User Data Dir:     {0}" -f $(if ($UserDataDir) { $UserDataDir } else { '(not found)' })) -ForegroundColor White
    Write-Host ("  Log File:          {0}" -f $logFile) -ForegroundColor White
    Write-Host ("  JSON Report:       {0}" -f $JsonReport) -ForegroundColor White
    Write-Host ''
    Write-Host ("  Total Findings:    {0}" -f $report.summary.totalFindings) -ForegroundColor $(if ($report.summary.totalFindings -gt 0) { 'Yellow' } else { 'Green' })
    Write-Host ("  Processes Killed:  {0}" -f $report.summary.processesKilled) -ForegroundColor $(if ($report.summary.processesKilled -gt 0) { 'Magenta' } else { 'White' })
    Write-Host ("  Ports Freed:       {0}" -f $report.summary.portsFreed) -ForegroundColor White
    Write-Host ("  Errors:            {0}" -f $report.summary.errors) -ForegroundColor $(if ($report.summary.errors -gt 0) { 'Red' } else { 'Green' })
    Write-Host ''

    if ($report.summary.totalFindings -eq 0) {
        Write-Host '  RESULT: CLEAN — no APGMS processes or locks detected' -ForegroundColor Green
    } elseif ($report.summary.errors -gt 0) {
        Write-Host '  RESULT: ERRORS — some processes could not be terminated' -ForegroundColor Red
    } elseif ($Mode -eq 'dryrun') {
        Write-Host '  RESULT: DRY RUN — issues detected but no action taken' -ForegroundColor Yellow
    } else {
        Write-Host '  RESULT: REMEDIATED — all detected issues resolved' -ForegroundColor Green
    }

    Write-Host ''
    Write-Host '  ===========================================' -ForegroundColor Cyan
    Write-Host ''
}

# ===========================================================================
# MAIN EXECUTION
# ===========================================================================

Write-Host ''
Write-Host '  ===========================================' -ForegroundColor Cyan
Write-Host '  APGMS DOCTOR v1.0' -ForegroundColor Cyan
Write-Host ("  Mode: {0}" -f $Mode.ToUpper()) -ForegroundColor Cyan
Write-Host ("  Time: {0}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')) -ForegroundColor Cyan
Write-Host '  ===========================================' -ForegroundColor Cyan
Write-Host ''

Write-Log 'INFO' "APGMS Doctor started (mode=$Mode, pid=$PID)"
Write-Log 'INFO' "Install dir: $InstallDir"
Write-Log 'INFO' "User data dir: $UserDataDir"

# --- Detection Phase ---

Write-Host '  DETECTION PHASE' -ForegroundColor White
Write-Host '  ===============' -ForegroundColor White
Write-Host ''

# 1. Find processes
$processes = Find-ApgmsProcesses
Build-ProcessTree -Processes $processes

# 2. Check ports
$portEntries = Find-PortUsage

# 3. Check PID file
$pidData = Find-PidFile

# 4. Check lock files
Find-LockFiles

Write-Host ''

# --- Remediation Phase ---

if ($report.summary.totalFindings -gt 0) {
    Write-Host '  REMEDIATION PHASE' -ForegroundColor White
    Write-Host '  =================' -ForegroundColor White
    Write-Host ''

    Invoke-Kill -Processes $processes -PortEntries ($report.portStatus | Where-Object { $_.state -eq 'LISTENING' })
    Remove-StalePidFile
}

# --- Report Phase ---

Show-Summary

# Write JSON report
try {
    $report | ConvertTo-Json -Depth 10 | Set-Content -Path $JsonReport -Encoding UTF8
    Write-Log 'INFO' "JSON report written to $JsonReport"
} catch {
    Write-Log 'ERROR' "Failed to write JSON report: $($_.Exception.Message)"
}

Write-Log 'INFO' 'APGMS Doctor complete'

# Exit code: 0 if clean or remediated, 1 if errors remain
if ($report.summary.errors -gt 0) {
    exit 1
} else {
    exit 0
}
