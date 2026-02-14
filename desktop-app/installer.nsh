; ---------------------------------------------------------------------------
; APGMS Custom NSIS Include — Process Tree Kill
;
; Overrides electron-builder's default CHECK_APP_RUNNING macro.
; The default macro uses `taskkill /im APGMS.exe` which kills ONLY the
; Electron process. APGMS spawns two persistent child processes:
;
;   1. node.exe  — Fastify API server (child of cmd.exe, child of APGMS.exe)
;   2. postgres.exe — Embedded PostgreSQL (detached daemon via pg_ctl)
;
; Without /T (tree kill), these survive and hold file handles in the install
; directory, blocking the installer from writing files.
;
; This custom macro:
;   Phase 1: Kills the APGMS.exe process tree (/T flag)
;   Phase 2: Kills orphaned postgres on port 5499 (APGMS-specific)
;   Phase 3: Kills orphaned API server on port 3210 (APGMS-specific)
;   Phase 4: Waits for Windows to release file handles
; ---------------------------------------------------------------------------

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
      DetailPrint `Closing "${PRODUCT_NAME}" and child processes...`

      ; ---------------------------------------------------------------
      ; Phase 1: Kill the APGMS.exe process tree with /T flag.
      ; This catches cmd.exe -> node.exe children spawned via safeSpawn.
      ; ---------------------------------------------------------------
      !ifdef INSTALL_MODE_PER_ALL_USERS
        nsExec::Exec `taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid"`
      !else
        nsExec::Exec `"$SYSDIR\cmd.exe" /c taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid" /FI "USERNAME eq %USERNAME%"`
      !endif

      ; ---------------------------------------------------------------
      ; Phase 2: Kill orphaned embedded-postgres (detached daemon).
      ; postgres.exe is started by pg_ctl which exits after launch,
      ; so it is NOT in the APGMS.exe process tree.
      ; Target by APGMS-specific port 5499 to avoid killing any
      ; standalone PostgreSQL installations the user may have.
      ; Requires Windows 10+ (PowerShell 5+ with Get-NetTCPConnection).
      ; ---------------------------------------------------------------
      nsExec::Exec `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Stop-Process -Id (Get-NetTCPConnection -LocalPort 5499 -State Listen -ErrorAction SilentlyContinue).OwningProcess -Force -ErrorAction SilentlyContinue"`

      ; ---------------------------------------------------------------
      ; Phase 3: Kill orphaned API server on APGMS-specific port 3210,
      ; in case node.exe survived the tree kill (e.g. if cmd.exe exited
      ; before node.exe was added to its job object).
      ; ---------------------------------------------------------------
      nsExec::Exec `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Stop-Process -Id (Get-NetTCPConnection -LocalPort 3210 -State Listen -ErrorAction SilentlyContinue).OwningProcess -Force -ErrorAction SilentlyContinue"`

      ; ---------------------------------------------------------------
      ; Phase 4: Wait for Windows to fully release file handles.
      ; After process termination, the kernel asynchronously closes
      ; handles. 3 seconds is the empirical safe margin.
      ; ---------------------------------------------------------------
      Sleep 3000

      ; Retry loop — verify APGMS.exe is gone
      StrCpy $R1 0

      _cc_loop:
        IntOp $R1 $R1 + 1

        !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
        ${if} $R0 == 0
          Sleep 1000
          ; Re-attempt full tree kill
          !ifdef INSTALL_MODE_PER_ALL_USERS
            nsExec::Exec `taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid"`
          !else
            nsExec::Exec `"$SYSDIR\cmd.exe" /c taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid" /FI "USERNAME eq %USERNAME%"`
          !endif
          ; Re-kill orphaned children by port
          nsExec::Exec `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Stop-Process -Id (Get-NetTCPConnection -LocalPort 5499,3210 -State Listen -ErrorAction SilentlyContinue).OwningProcess -Force -ErrorAction SilentlyContinue"`
          Sleep 2000

          !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
          ${If} $R0 == 0
            DetailPrint `Waiting for "${PRODUCT_NAME}" to close.`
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
    ${endIf}
  ${endIf}
!macroend
