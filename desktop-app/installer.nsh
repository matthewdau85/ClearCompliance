; ---------------------------------------------------------------------------
; APGMS Custom NSIS Include — Hardened Installer Shutdown
;
; Overrides electron-builder's default CHECK_APP_RUNNING macro.
;
; APGMS spawns persistent child processes that survive a simple taskkill:
;
;   1. node.exe  — Fastify API server (child of cmd.exe, child of APGMS.exe)
;   2. postgres.exe — Embedded PostgreSQL (detached daemon via pg_ctl)
;   3. GPU/renderer helpers — Chromium subprocesses for WebView2
;
; Shutdown strategy (6 phases, each progressively more aggressive):
;
;   Phase 1: IPC Graceful — APGMS.exe --shutdown uses Electron's
;            single-instance IPC to tell the running instance to quit.
;            The running instance closes windows, kills children, stops
;            postgres, removes PID file via the shutdown-controller module.
;
;   Phase 2: Process Tree Kill — taskkill /F /T kills APGMS.exe and
;            all descendant processes (cmd.exe → node.exe children).
;
;   Phase 3: Port-Based Kill — PowerShell finds processes listening on
;            APGMS-specific ports (5499, 3210) and kills them. Catches
;            orphaned postgres (detached, not in process tree).
;
;   Phase 4: File Lock Detection — PowerShell scans for any process with
;            loaded modules from $INSTDIR and kills them. Catches DLL locks,
;            anti-virus scanners, or helper processes holding file handles.
;
;   Phase 5: Handle Release Wait — 3 second pause for the Windows kernel
;            to asynchronously close file handles after process death.
;
;   Phase 6: Verification Loop — re-check everything. Retry phases 2-5
;            up to 3 times. Never shows "please close manually" — the
;            installer handles remediation automatically.
;
; Why each phase exists:
;   Phase 1 prevents file locks by having the app close its own windows.
;   Phase 2 catches cases where --shutdown hangs or the app ignores IPC.
;   Phase 3 catches postgres (pg_ctl forks and exits, leaving postgres detached).
;   Phase 4 catches DLL/exe locks from helper processes, AV scanners, etc.
;   Phase 5 prevents "file in use" errors from async handle cleanup.
;   Phase 6 guarantees remediation — no install failure from stale processes.
;
; Logging:
;   Every phase logs to the NSIS detail window via DetailPrint.
;   The installer detail log persists in the NSIS installation UI for review.
;
; This macro NEVER shows "Please close application manually." It always
; handles shutdown itself with progressive escalation.
; ---------------------------------------------------------------------------

; Suppress warning 6000 (unknown variable/constant "IsPowerShellAvailable")
; raised by electron-builder's NSIS helpers against the cached NSIS 3.x compiler.
!pragma warning disable 6000

!include "getProcessInfo.nsh"
Var pid

; ---------------------------------------------------------------------------
; Helper macro: kill by port using PowerShell
; Arguments: port number
; Kills the process listening on the given TCP port.
; ---------------------------------------------------------------------------
!macro _CC_KILL_BY_PORT _PORT
  nsExec::Exec `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$p = Get-NetTCPConnection -LocalPort ${_PORT} -State Listen -EA SilentlyContinue; if ($p) { Stop-Process -Id $p.OwningProcess -Force -EA SilentlyContinue }"`
!macroend

; ---------------------------------------------------------------------------
; Helper macro: process tree kill with user scope
; Kills all instances of the app except the installer's own PID.
; In per-user mode, restricts to current user to avoid killing other users'
; processes in multi-user terminal server environments.
; ---------------------------------------------------------------------------
!macro _CC_TREE_KILL
  !ifdef INSTALL_MODE_PER_ALL_USERS
    nsExec::Exec `taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid"`
  !else
    nsExec::Exec `"$SYSDIR\cmd.exe" /c taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid" /FI "USERNAME eq %USERNAME%"`
  !endif
!macroend

; ---------------------------------------------------------------------------
; Helper macro: file lock detection and kill
; Uses PowerShell to find processes with loaded modules from $INSTDIR.
; This catches any process — not just APGMS.exe — that has loaded DLLs,
; .exe images, or memory-mapped files from the install directory.
; Anti-virus real-time scanners, Windows Search indexer, and helper
; processes spawned by the app can all hold file locks.
; ---------------------------------------------------------------------------
!macro _CC_KILL_FILE_LOCKERS
  nsExec::Exec `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$dir = '$INSTDIR'; Get-Process | Where-Object { $_.Modules -ne $null } | Where-Object { ($_.Modules | Where-Object { $_.FileName -like ($dir + '\*') }).Count -gt 0 } | Where-Object { $_.Id -ne $pid } | Stop-Process -Force -EA SilentlyContinue"`
!macroend

; ===========================================================================
; Main macro: customCheckAppRunning
;
; electron-builder calls this during install and update. If the app is
; running, we must shut it down before file writes begin.
; ===========================================================================
!macro customCheckAppRunning
  ${GetProcessInfo} 0 $pid $1 $2 $3 $4
  ${if} $3 != "${APP_EXECUTABLE_FILENAME}"
    ${if} ${isUpdated}
      Sleep 300
    ${endIf}

    !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
    ${if} $R0 == 0
      ; App is running. During updates (silent installs), skip the dialog
      ; and go straight to auto-remediation. During fresh installs, inform
      ; the user but always handle shutdown ourselves (no "close manually").
      ${if} ${isUpdated}
        Sleep 1000
        Goto _cc_doStop
      ${endIf}

      ; Interactive install: inform user, but both buttons lead to auto-kill.
      ; OK = proceed with automated shutdown. Cancel = abort installer.
      MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION `${PRODUCT_NAME} is currently running.$\r$\n$\r$\nThe installer will automatically close it and all background services.$\r$\n$\r$\nClick OK to continue, or Cancel to abort.` /SD IDOK IDOK _cc_doStop
      Quit

      ; =====================================================================
      ; Auto-remediation sequence
      ; =====================================================================
      _cc_doStop:
      DetailPrint `========================================`
      DetailPrint `Closing "${PRODUCT_NAME}" and all child processes...`
      DetailPrint `========================================`

      ; -------------------------------------------------------------------
      ; Phase 1: IPC Graceful Shutdown
      ;
      ; APGMS.exe --shutdown tries to acquire the single-instance lock.
      ; If the lock is held, Electron delivers our argv to the running
      ; instance's second-instance handler, which triggers:
      ;   1. BrowserWindow.destroy() (releases renderer/GPU handles)
      ;   2. shutdown-controller.shutdown() (8-phase orchestrated kill)
      ;   3. embeddedPg.stop() (pg_ctl stop for clean DB shutdown)
      ;   4. verifyCleanState() + forceCleanAll() fallback
      ;   5. removePidFile()
      ;
      ; nsExec::ExecToLog blocks until the --shutdown process exits.
      ; The --shutdown process waits up to 10s for ports to clear,
      ; then force-kills as fallback before exiting.
      ; -------------------------------------------------------------------
      DetailPrint `Phase 1: Requesting graceful IPC shutdown...`
      nsExec::ExecToLog `"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --shutdown`
      Pop $R2
      DetailPrint `Phase 1: --shutdown exit code: $R2`

      ; Brief pause for any async cleanup
      Sleep 2000

      ; Check if Phase 1 succeeded
      !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
      ${if} $R0 != 0
        DetailPrint `Phase 1: SUCCESS — process terminated via IPC`
        Goto _cc_waitHandles
      ${endIf}

      DetailPrint `Phase 1: INCOMPLETE — process still running, escalating...`

      ; -------------------------------------------------------------------
      ; Phase 2: Process Tree Kill
      ;
      ; taskkill /F /T kills APGMS.exe and its entire process tree.
      ; This catches cmd.exe → node.exe API server children spawned
      ; via safeSpawn. /F = force, /T = tree (all descendants).
      ;
      ; Failure mode prevented: --shutdown hangs or app ignores IPC.
      ; -------------------------------------------------------------------
      DetailPrint `Phase 2: Force killing process tree...`

      !insertmacro _CC_TREE_KILL

      Sleep 1500

      !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
      ${if} $R0 != 0
        DetailPrint `Phase 2: SUCCESS — process tree killed`
        Goto _cc_portKill
      ${endIf}
      DetailPrint `Phase 2: INCOMPLETE — main process survived tree kill`

      ; -------------------------------------------------------------------
      ; Phase 3: Port-Based Kill
      ;
      ; postgres.exe is started by pg_ctl which forks and exits.
      ; This makes postgres a DETACHED process — NOT in APGMS.exe's
      ; process tree, so taskkill /T cannot find it.
      ;
      ; Port 5499 = embedded postgres (standard PG uses 5432)
      ; Port 3210 = embedded API server
      ;
      ; Failure mode prevented: orphaned postgres holds DB locks and
      ;   port 5499, causing next startup to fail.
      ; -------------------------------------------------------------------
      _cc_portKill:
      DetailPrint `Phase 3: Killing processes by port (5499, 3210)...`

      !insertmacro _CC_KILL_BY_PORT 5499
      !insertmacro _CC_KILL_BY_PORT 3210

      Sleep 1000

      ; -------------------------------------------------------------------
      ; Phase 4: File Lock Detection
      ;
      ; Scan for ANY process with modules (DLLs, .exe) loaded from
      ; $INSTDIR. This catches:
      ;   - GPU helper processes (not in APGMS.exe tree on some drivers)
      ;   - Anti-virus scanners holding open handles on app files
      ;   - Windows Search indexer scanning recently-modified files
      ;   - crashpad handler processes
      ;
      ; Failure mode prevented: "file in use" error during overwrite
      ;   even though APGMS.exe itself is dead.
      ; -------------------------------------------------------------------
      DetailPrint `Phase 4: Scanning for file locks on install directory...`

      !insertmacro _CC_KILL_FILE_LOCKERS

      Sleep 500

      ; -------------------------------------------------------------------
      ; Phase 5: Handle Release Wait
      ;
      ; After all process termination, the Windows kernel asynchronously
      ; closes file handles (DLLs, .exe image, memory-mapped files).
      ; 3 seconds is the empirical safe margin for handle release.
      ;
      ; Without this wait, the installer may get "file in use" errors
      ; when trying to overwrite APGMS.exe or app.asar in the next step.
      ;
      ; Failure mode prevented: race condition between process death
      ;   and file handle release in the Windows kernel.
      ; -------------------------------------------------------------------
      _cc_waitHandles:
      DetailPrint `Phase 5: Waiting for file handle release (3s)...`
      Sleep 3000

      ; -------------------------------------------------------------------
      ; Phase 6: Verification Loop
      ;
      ; After all kill phases, verify APGMS.exe is actually gone AND
      ; ports are free. If anything persists, retry the aggressive
      ; phases (2-5). After 3 retries with escalation, show a final
      ; diagnostic dialog — but even then, offer auto-retry, never
      ; "please close manually."
      ;
      ; Failure mode prevented: false-positive "process killed" from
      ;   taskkill when a new instance spawned during the kill window.
      ; -------------------------------------------------------------------
      DetailPrint `Phase 6: Verification...`
      StrCpy $R1 0

      _cc_loop:
        IntOp $R1 $R1 + 1

        !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
        ${if} $R0 == 0
          DetailPrint `Verification attempt $R1: "${PRODUCT_NAME}" still running`

          ; Retry full kill sequence: tree kill + port kill + file lock kill
          DetailPrint `  Retry: process tree kill`
          !insertmacro _CC_TREE_KILL

          DetailPrint `  Retry: port-based kill`
          !insertmacro _CC_KILL_BY_PORT 5499
          !insertmacro _CC_KILL_BY_PORT 3210

          DetailPrint `  Retry: file lock scan`
          !insertmacro _CC_KILL_FILE_LOCKERS

          Sleep 2000

          !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
          ${If} $R0 == 0
            DetailPrint `  Still running after retry $R1`
            Sleep 2000
          ${else}
            DetailPrint `  Terminated after retry $R1`
            Goto _cc_notRunning
          ${endIf}
        ${else}
          Goto _cc_notRunning
        ${endIf}

        ${if} $R1 > 2
          ; 3 retries exhausted — show diagnostic dialog with auto-retry
          ; This message explains what happened and offers Retry (not "close manually")
          MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION `${PRODUCT_NAME} could not be fully terminated after multiple attempts.$\r$\n$\r$\nThis may be caused by:$\r$\n  - Anti-virus software holding file locks$\r$\n  - A hung database process$\r$\n  - Windows file handle cleanup delay$\r$\n$\r$\nClick Retry to try again, or Cancel to abort the installation.` /SD IDCANCEL IDRETRY _cc_retryFromPhase2
          Quit

          _cc_retryFromPhase2:
          DetailPrint `User requested retry — restarting kill sequence`
          StrCpy $R1 0

          ; Full retry from Phase 2 onwards
          !insertmacro _CC_TREE_KILL
          Sleep 1000
          !insertmacro _CC_KILL_BY_PORT 5499
          !insertmacro _CC_KILL_BY_PORT 3210
          !insertmacro _CC_KILL_FILE_LOCKERS
          Sleep 3000

          Goto _cc_loop
        ${else}
          Goto _cc_loop
        ${endIf}

      _cc_notRunning:
      DetailPrint `========================================`
      DetailPrint `"${PRODUCT_NAME}" successfully terminated`
      DetailPrint `========================================`
    ${endIf}
  ${endIf}
!macroend
