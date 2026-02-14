#Requires -Version 5.1
<#
.SYNOPSIS
    APGMS Desktop - Full cleanup and recovery script.

.DESCRIPTION
    Safely kills all APGMS-related processes, frees ports 5499/3210,
    optionally removes the pgdata directory, and clears residual install
    files. Run this before reinstalling if the installer fails.

.PARAMETER RemovePgData
    If specified, backs up and removes the PostgreSQL data directory.

.PARAMETER RemoveInstall
    If specified, removes the entire install directory after killing processes.

.PARAMETER Unattended
    If specified, does not prompt for confirmation.

.EXAMPLE
    .\apgms-cleanup.ps1
    .\apgms-cleanup.ps1 -RemovePgData
    .\apgms-cleanup.ps1 -RemovePgData -RemoveInstall -Unattended
#>

[CmdletBinding()]
param(
    [switch]$RemovePgData,
    [switch]$RemoveInstall,
    [switch]$Unattended
)

$ErrorActionPreference = 'Continue'

# --- Log setup ---
$timestamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$logDir = "$env:APPDATA\apgms-desktop\logs"
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
$logFile = Join-Path $logDir "cleanup_$timestamp.log"

function Log {
    param([string]$Message, [string]$Level = 'INFO')
    $ts = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    $line = "[$ts] [$Level] $Message"
    Write-Host $line
    Add-Content -Path $logFile -Value $line
}

Log "APGMS Cleanup starting"
Log "Log file: $logFile"

# --- Phase 1: Kill APGMS processes ---
Log "Phase 1: Killing APGMS processes..."

$processNames = @('APGMS', 'APGMS.exe')
$killed = 0

foreach ($name in $processNames) {
    $procs = Get-Process -Name $name -ErrorAction SilentlyContinue
    foreach ($proc in $procs) {
        Log "  Killing $($proc.ProcessName) (PID=$($proc.Id))"
        Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
        $killed++
    }
}

# --- Phase 2: Kill postgres processes ---
Log "Phase 2: Killing PostgreSQL processes..."

$pgNames = @('postgres', 'pg_ctl', 'initdb')
foreach ($name in $pgNames) {
    $procs = Get-Process -Name $name -ErrorAction SilentlyContinue
    foreach ($proc in $procs) {
        Log "  Killing $($proc.ProcessName) (PID=$($proc.Id))"
        Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
        $killed++
    }
}

# --- Phase 3: Kill node processes spawned from APGMS install dir ---
Log "Phase 3: Killing node processes from APGMS directories..."

$installDirs = @(
    "$env:LOCALAPPDATA\Programs\apgms-desktop",
    "$env:ProgramFiles\APGMS",
    "${env:ProgramFiles(x86)}\APGMS"
)

$nodeProcs = Get-Process -Name 'node' -ErrorAction SilentlyContinue
foreach ($proc in $nodeProcs) {
    try {
        $exePath = $proc.MainModule.FileName
        foreach ($dir in $installDirs) {
            if ($exePath -and $exePath.StartsWith($dir, [System.StringComparison]::OrdinalIgnoreCase)) {
                Log "  Killing node.exe (PID=$($proc.Id)) from $exePath"
                Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
                $killed++
                break
            }
        }
    } catch {
        # Can't access MainModule - skip
    }
}

Log "  Total killed: $killed"

# --- Phase 4: Free ports ---
Log "Phase 4: Freeing ports 5499 and 3210..."

foreach ($port in @(5499, 3210)) {
    $connections = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    foreach ($conn in $connections) {
        $pid = $conn.OwningProcess
        if ($pid -and $pid -ne 0) {
            Log "  Port $port held by PID=$pid - killing"
            Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
        }
    }
}

Start-Sleep -Seconds 2

# Verify ports are free
foreach ($port in @(5499, 3210)) {
    $still = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if ($still) {
        Log "  WARNING: Port $port still occupied after cleanup" 'WARN'
    } else {
        Log "  Port $port is free"
    }
}

# --- Phase 5: Remove PID file ---
Log "Phase 5: Removing PID file..."

$pidFile = "$env:APPDATA\apgms-desktop\apgms.pid"
if (Test-Path $pidFile) {
    Remove-Item $pidFile -Force
    Log "  Removed $pidFile"
} else {
    Log "  No PID file found"
}

# --- Phase 6: Handle pgdata ---
$pgDataDir = "$env:APPDATA\apgms-desktop\pgdata"

if ($RemovePgData) {
    Log "Phase 6: Removing PostgreSQL data directory..."
    if (Test-Path $pgDataDir) {
        # Back up first
        $backupDir = "$env:APPDATA\apgms-desktop\pgdata_backup_$timestamp"
        Log "  Backing up to $backupDir"
        try {
            Rename-Item $pgDataDir $backupDir -ErrorAction Stop
            Log "  pgdata backed up (rename to $backupDir)"
        } catch {
            Log "  Backup failed: $($_.Exception.Message) - trying force remove" 'WARN'
            Remove-Item $pgDataDir -Recurse -Force -ErrorAction SilentlyContinue
        }
    } else {
        Log "  No pgdata directory found"
    }
} else {
    if (Test-Path $pgDataDir) {
        Log "Phase 6: pgdata exists at $pgDataDir (use -RemovePgData to remove)"
    } else {
        Log "Phase 6: No pgdata directory"
    }
}

# --- Phase 7: Remove PG binary cache ---
Log "Phase 7: Removing PG binary cache..."

$pgNativeDir = "$env:APPDATA\apgms-desktop\pg-native"
if (Test-Path $pgNativeDir) {
    Remove-Item $pgNativeDir -Recurse -Force -ErrorAction SilentlyContinue
    Log "  Removed $pgNativeDir"
} else {
    Log "  No pg-native cache found"
}

# --- Phase 8: Remove install directory ---
if ($RemoveInstall) {
    Log "Phase 8: Removing install directories..."

    foreach ($dir in $installDirs) {
        if (Test-Path $dir) {
            if (-not $Unattended) {
                $confirm = Read-Host "  Remove $dir ? (y/N)"
                if ($confirm -ne 'y') {
                    Log "  Skipped $dir (user declined)"
                    continue
                }
            }
            Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue
            if (Test-Path $dir) {
                Log "  WARNING: Could not fully remove $dir" 'WARN'
            } else {
                Log "  Removed $dir"
            }
        }
    }
} else {
    Log "Phase 8: Skipped install directory removal (use -RemoveInstall)"
}

# --- Phase 9: Clean registry (uninstall entries) ---
if ($RemoveInstall) {
    Log "Phase 9: Cleaning registry uninstall entries..."

    $regPaths = @(
        'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
        'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*'
    )

    foreach ($regPath in $regPaths) {
        $entries = Get-ItemProperty $regPath -ErrorAction SilentlyContinue |
            Where-Object { $_.DisplayName -like '*APGMS*' }
        foreach ($entry in $entries) {
            $key = $entry.PSPath
            Log "  Removing registry: $($entry.DisplayName) at $key"
            Remove-Item $key -Force -ErrorAction SilentlyContinue
        }
    }
} else {
    Log "Phase 9: Skipped registry cleanup (use -RemoveInstall)"
}

# --- Summary ---
Log ""
Log "=== Cleanup complete ==="
Log "Log: $logFile"
Log ""
Log "Next steps:"
Log "  1. Run the APGMS installer"
Log "  2. Install to default location (do NOT choose Program Files)"
Log "  3. Launch APGMS from Desktop or Start Menu shortcut"
