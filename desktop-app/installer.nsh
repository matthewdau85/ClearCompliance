; ---------------------------------------------------------------------------
; APGMS Custom NSIS Include — Installer-Safe Shutdown
;
; Overrides electron-builder's default CHECK_APP_RUNNING macro.
;
; APGMS spawns persistent child processes that survive a simple taskkill:
;
;   1. node.exe  — Fastify API server (child of cmd.exe, child of APGMS.exe)
;   2. postgres.exe — Embedded PostgreSQL (detached daemon via pg_ctl)
;
; This custom macro uses a two-phase shutdown strategy:
;
;   Phase 1: Graceful — call APGMS.exe --shutdown which reads the PID file,
;            sends SIGTERM to children, waits, then SIGKILL survivors.
;   Phase 2: Force — if graceful shutdown fails, kill the APGMS.exe process
;            tree and orphaned postgres/node by port number.
;   Phase 3: Wait for Windows to release file handles.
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
      DetailPrint `Closing "${PRODUCT_NAME}" and child processes...`

      ; ---------------------------------------------------------------
      ; Phase 1: Graceful shutdown via --shutdown CLI flag.
      ;
      ; APGMS.exe --shutdown reads the PID file, kills children with
      ; escalation (SIGTERM → wait → SIGKILL), kills by port, and
      ; cleans up the PID file. Timeout after 10 seconds.
      ; ---------------------------------------------------------------
      DetailPrint `Requesting graceful shutdown...`
      nsExec::ExecToLog `"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --shutdown`
      Pop $R2
      DetailPrint `Graceful shutdown exit code: $R2`

      ; Brief wait for --shutdown to complete its work
      Sleep 2000

      ; Check if APGMS.exe is still running after graceful shutdown
      !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
      ${if} $R0 == 0
        DetailPrint `Graceful shutdown incomplete — using force kill`
        Goto _cc_forceKill
      ${else}
        DetailPrint `Graceful shutdown succeeded`
        Goto _cc_waitHandles
      ${endIf}

      ; ---------------------------------------------------------------
      ; Phase 2: Force kill — process tree + orphaned children by port.
      ;
      ; This is the fallback if --shutdown failed or timed out.
      ; ---------------------------------------------------------------
      _cc_forceKill:
      DetailPrint `Force killing "${PRODUCT_NAME}" process tree...`

      ; Kill the APGMS.exe process tree with /T flag.
      ; This catches cmd.exe → node.exe children spawned via safeSpawn.
      !ifdef INSTALL_MODE_PER_ALL_USERS
        nsExec::Exec `taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid"`
      !else
        nsExec::Exec `"$SYSDIR\cmd.exe" /c taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid" /FI "USERNAME eq %USERNAME%"`
      !endif

      ; Kill orphaned embedded-postgres (detached daemon not in process tree).
      ; Target by APGMS-specific port 5499 to avoid killing standalone PostgreSQL.
      nsExec::Exec `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Stop-Process -Id (Get-NetTCPConnection -LocalPort 5499 -State Listen -ErrorAction SilentlyContinue).OwningProcess -Force -ErrorAction SilentlyContinue"`

      ; Kill orphaned API server on APGMS-specific port 3210.
      nsExec::Exec `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Stop-Process -Id (Get-NetTCPConnection -LocalPort 3210 -State Listen -ErrorAction SilentlyContinue).OwningProcess -Force -ErrorAction SilentlyContinue"`

      ; ---------------------------------------------------------------
      ; Phase 3: Wait for Windows to release file handles.
      ;
      ; After process termination, the kernel asynchronously closes
      ; handles. 3 seconds is the empirical safe margin.
      ; ---------------------------------------------------------------
      _cc_waitHandles:
      DetailPrint `Waiting for file handles to be released...`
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
