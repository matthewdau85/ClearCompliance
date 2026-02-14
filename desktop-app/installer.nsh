; ---------------------------------------------------------------------------
; APGMS Custom NSIS Include — Bulletproof Installer Shutdown
;
; Overrides electron-builder's default CHECK_APP_RUNNING macro.
;
; APGMS spawns persistent child processes that survive a simple taskkill:
;
;   1. node.exe  — Fastify API server (child of cmd.exe, child of APGMS.exe)
;   2. postgres.exe — Embedded PostgreSQL (detached daemon via pg_ctl)
;   3. GPU/renderer helpers — Chromium subprocesses for WebView2
;
; Shutdown strategy (4 phases, each progressively more aggressive):
;
;   Phase 1: IPC Graceful — APGMS.exe --shutdown uses Electron's
;            single-instance IPC to tell the running instance to quit.
;            The running instance closes windows, kills children, stops
;            postgres, removes PID file. Cleanest path.
;
;   Phase 2: Process Tree Kill — taskkill /F /T kills APGMS.exe and
;            all descendant processes (cmd.exe → node.exe children).
;
;   Phase 3: Port-Based Kill — PowerShell finds processes listening on
;            APGMS-specific ports (5499, 3210) and kills them. Catches
;            orphaned postgres (detached, not in process tree).
;
;   Phase 4: Handle Release Wait — 3 second pause for the Windows kernel
;            to asynchronously close file handles after process death.
;
;   Verification: after each kill attempt, re-check if APGMS.exe is
;   still running. Only proceed to install when verified dead.
;
; Why each phase exists:
;   Phase 1 prevents file locks by having the app close its own windows.
;   Phase 2 catches cases where --shutdown hangs or the app ignores IPC.
;   Phase 3 catches postgres (pg_ctl forks and exits, leaving postgres detached).
;   Phase 4 prevents "file in use" errors from async handle cleanup.
; ---------------------------------------------------------------------------

; Suppress warning 6000 (unknown variable/constant "IsPowerShellAvailable")
; raised by electron-builder's NSIS helpers against the cached NSIS 3.x compiler.
!pragma warning disable 6000

!include "getProcessInfo.nsh"
Var pid

!macro customCheckAppRunning
  ${GetProcessInfo} 0 $pid $1 $2 $3 $4
  ${if} $3 != "${APP_EXECUTABLE_FILENAME}"
    ${if} ${isUpdated}
      Sleep 300
    ${endIf}

    !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
    ${if} $R0 == 0
      ${if} ${isUpdated}
        Sleep 1000
        Goto _cc_doStop
      ${endIf}
      MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "$(appRunning)" /SD IDOK IDOK _cc_doStop
      Quit

      _cc_doStop:
      DetailPrint `Closing "${PRODUCT_NAME}" and all child processes...`

      ; ---------------------------------------------------------------
      ; Phase 1: IPC Graceful Shutdown
      ;
      ; APGMS.exe --shutdown tries to acquire the single-instance lock.
      ; If the lock is held, Electron delivers our argv to the running
      ; instance's second-instance handler, which calls app.quit().
      ; The running instance then closes windows, kills API server,
      ; stops postgres, and removes the PID file.
      ;
      ; nsExec::ExecToLog blocks until the --shutdown process exits.
      ; The --shutdown process waits up to 10s for ports to clear,
      ; then force-kills as fallback before exiting.
      ; ---------------------------------------------------------------
      DetailPrint `Phase 1: Requesting graceful IPC shutdown...`
      nsExec::ExecToLog `"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --shutdown`
      Pop $R2
      DetailPrint `Phase 1 exit code: $R2`

      ; Wait for any remaining handle cleanup
      Sleep 2000

      ; Verify APGMS.exe is gone
      !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
      ${if} $R0 != 0
        ; Phase 1 succeeded — skip to handle wait
        DetailPrint `Phase 1 succeeded — process terminated`
        Goto _cc_waitHandles
      ${endIf}

      ; Still running — fall through to Phase 2
      DetailPrint `Phase 1 incomplete — escalating to force kill`

      ; ---------------------------------------------------------------
      ; Phase 2: Process Tree Kill
      ;
      ; taskkill /F /T kills APGMS.exe and its entire process tree.
      ; This catches cmd.exe → node.exe API server children that were
      ; spawned via safeSpawn. The /F flag forces immediate termination.
      ; ---------------------------------------------------------------
      _cc_forceKill:
      DetailPrint `Phase 2: Force killing process tree...`

      !ifdef INSTALL_MODE_PER_ALL_USERS
        nsExec::Exec `taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid"`
      !else
        nsExec::Exec `"$SYSDIR\cmd.exe" /c taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid" /FI "USERNAME eq %USERNAME%"`
      !endif

      Sleep 1000

      ; ---------------------------------------------------------------
      ; Phase 3: Port-Based Kill
      ;
      ; postgres.exe is started by pg_ctl which forks and exits.
      ; This makes postgres a DETACHED process — it is NOT in the
      ; APGMS.exe process tree, so taskkill /T cannot find it.
      ;
      ; We use PowerShell to find the process listening on APGMS-specific
      ; ports and kill it. Port 5499 = postgres, Port 3210 = API server.
      ; Standard PostgreSQL uses 5432, so this won't hit user installs.
      ; ---------------------------------------------------------------
      DetailPrint `Phase 3: Killing orphaned processes by port...`

      ; Kill postgres on port 5499
      nsExec::Exec `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$p = Get-NetTCPConnection -LocalPort 5499 -State Listen -EA SilentlyContinue; if ($p) { Stop-Process -Id $p.OwningProcess -Force -EA SilentlyContinue }"`

      ; Kill API server on port 3210
      nsExec::Exec `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$p = Get-NetTCPConnection -LocalPort 3210 -State Listen -EA SilentlyContinue; if ($p) { Stop-Process -Id $p.OwningProcess -Force -EA SilentlyContinue }"`

      ; ---------------------------------------------------------------
      ; Phase 4: Handle Release Wait
      ;
      ; After all process termination, the Windows kernel asynchronously
      ; closes file handles (DLLs, .exe image, memory-mapped files).
      ; 3 seconds is the empirical safe margin for handle release.
      ;
      ; Without this wait, the installer may get "file in use" errors
      ; when trying to overwrite APGMS.exe or app.asar in the next step.
      ; ---------------------------------------------------------------
      _cc_waitHandles:
      DetailPrint `Phase 4: Waiting for file handle release...`
      Sleep 3000

      ; ---------------------------------------------------------------
      ; Verification Loop
      ;
      ; After all kill phases, verify APGMS.exe is actually gone.
      ; If it persists, retry the force kill sequence. After 3 retries,
      ; show an error dialog — this should never happen in practice
      ; because the 4-phase sequence is comprehensive.
      ; ---------------------------------------------------------------
      StrCpy $R1 0

      _cc_loop:
        IntOp $R1 $R1 + 1

        !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
        ${if} $R0 == 0
          DetailPrint `Verification: "${PRODUCT_NAME}" still running (attempt $R1)`

          ; Retry kill sequence
          !ifdef INSTALL_MODE_PER_ALL_USERS
            nsExec::Exec `taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid"`
          !else
            nsExec::Exec `"$SYSDIR\cmd.exe" /c taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid" /FI "USERNAME eq %USERNAME%"`
          !endif

          ; Retry port kill
          nsExec::Exec `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$p = Get-NetTCPConnection -LocalPort 5499,3210 -State Listen -EA SilentlyContinue; if ($p) { Stop-Process -Id $p.OwningProcess -Force -EA SilentlyContinue }"`

          Sleep 2000

          !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
          ${If} $R0 == 0
            DetailPrint `Still running after retry $R1`
            Sleep 2000
          ${else}
            Goto _cc_notRunning
          ${endIf}
        ${else}
          Goto _cc_notRunning
        ${endIf}

        ${if} $R1 > 2
          MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDCANCEL IDRETRY _cc_loop
          Quit
        ${else}
          Goto _cc_loop
        ${endIf}

      _cc_notRunning:
      DetailPrint `"${PRODUCT_NAME}" successfully terminated`
    ${endIf}
  ${endIf}
!macroend
