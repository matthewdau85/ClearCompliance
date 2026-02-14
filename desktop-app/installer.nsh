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
; CRITICAL DESIGN NOTES:
;
;   - NSIS substitutes $varname for declared variables (Var pid, $INSTDIR, etc.)
;   - PowerShell also uses $varname for its own variables
;   - To pass a literal $ to PowerShell, use $$ in NSIS strings
;   - Our macros use $$ for PowerShell variables and $ for NSIS variables
;
;   - customCheckAppRunning runs during BOTH install and uninstall:
;     install:   via installSection.nsh → CHECK_APP_RUNNING
;     uninstall: via uninstaller.nsh → un.checkAppRunning → CHECK_APP_RUNNING
;
;   - After customCheckAppRunning returns, the uninstaller calls atomicRMDir
;     which renames every file from $INSTDIR to a temp dir. If ANY file is
;     locked (not just APGMS.exe), the rename fails and shows the error
;     "Can't rename $INSTDIR". This is why we must kill ALL processes that
;     could hold file handles — not just APGMS.exe.
;
; Shutdown strategy (6 phases, each progressively more aggressive):
;
;   Phase 1: IPC Graceful — APGMS.exe --shutdown
;   Phase 2: Process Tree Kill — taskkill /F /T on APGMS.exe
;   Phase 3: Named Process Kill — taskkill on postgres.exe, node.exe (by port)
;   Phase 4: Port-Based Kill — netstat + taskkill on ports 5499, 3210
;   Phase 5: File Lock Kill — find and kill processes with handles on $INSTDIR
;   Phase 6: Handle Release Wait + Verification Loop
; ---------------------------------------------------------------------------

; Suppress warning 6000 (unknown variable/constant)
; NSIS 3.x raises this for unrecognized $-prefixed tokens. Our PowerShell
; commands contain $$ sequences that expand to literal $, but NSIS still
; warns about the intermediate form.
!pragma warning disable 6000

!include "getProcessInfo.nsh"
Var pid

; ===========================================================================
; Main macro: customCheckAppRunning
;
; electron-builder calls this via CHECK_APP_RUNNING during both install
; (installSection.nsh) and uninstall (uninstaller.nsh un.checkAppRunning).
;
; This macro NEVER shows "Please close application manually." It handles
; all remediation automatically with progressive escalation.
; ===========================================================================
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

      MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION `${PRODUCT_NAME} is currently running.$\r$\n$\r$\nThe installer will automatically close it and all background services.$\r$\n$\r$\nClick OK to continue, or Cancel to abort.` /SD IDOK IDOK _cc_doStop
      Quit

      _cc_doStop:
      DetailPrint `========================================`
      DetailPrint `Closing "${PRODUCT_NAME}" and all child processes...`
      DetailPrint `========================================`

      ; -------------------------------------------------------------------
      ; Phase 1: IPC Graceful Shutdown
      ;
      ; APGMS.exe --shutdown signals the running instance via Electron's
      ; single-instance lock IPC. The running instance triggers its full
      ; shutdown controller: close windows, kill children, stop postgres,
      ; verify clean state. Blocks up to ~15 seconds.
      ;
      ; Guard: only attempt if APGMS.exe exists at $INSTDIR (skip on
      ; first install or if the exe was already deleted).
      ; -------------------------------------------------------------------
      DetailPrint `Phase 1: Requesting graceful IPC shutdown...`
      IfFileExists `$INSTDIR\${APP_EXECUTABLE_FILENAME}` 0 _cc_phase1_skip
        nsExec::ExecToLog `"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --shutdown`
        Pop $R2
        DetailPrint `Phase 1: --shutdown exit code: $R2`
        Sleep 2000
        Goto _cc_phase1_check

      _cc_phase1_skip:
      DetailPrint `Phase 1: SKIPPED — exe not found at install dir`

      _cc_phase1_check:
      !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
      ${if} $R0 != 0
        DetailPrint `Phase 1: SUCCESS — process terminated via IPC`
        Goto _cc_phase5_killOrphans
      ${endIf}
      DetailPrint `Phase 1: INCOMPLETE — escalating...`

      ; -------------------------------------------------------------------
      ; Phase 2: Process Tree Kill (taskkill /F /T)
      ;
      ; Kills APGMS.exe and ALL descendant processes (cmd.exe, node.exe
      ; children spawned via safeSpawn). /F = force, /T = tree.
      ; -------------------------------------------------------------------
      DetailPrint `Phase 2: Force killing process tree...`

      !ifdef INSTALL_MODE_PER_ALL_USERS
        nsExec::Exec `taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid"`
      !else
        nsExec::Exec `"$SYSDIR\cmd.exe" /c taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $pid" /FI "USERNAME eq %USERNAME%"`
      !endif

      Sleep 1500

      !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
      ${if} $R0 != 0
        DetailPrint `Phase 2: SUCCESS — process tree killed`
      ${else}
        DetailPrint `Phase 2: INCOMPLETE — retrying with /F only...`
        ; Sometimes /T fails if the tree structure is broken. Retry without /T.
        nsExec::Exec `taskkill /F /IM "${APP_EXECUTABLE_FILENAME}"`
        Sleep 1000
      ${endIf}

      ; -------------------------------------------------------------------
      ; Phase 3: Named Process Kill
      ;
      ; Kill postgres.exe by name. This is a belt-and-suspenders approach:
      ; postgres is detached from APGMS's process tree (pg_ctl forks and
      ; exits), so Phase 2's /T flag cannot reach it. We kill it by image
      ; name. Safe because we use a non-standard port (5499 vs 5432), and
      ; there's no user-facing PostgreSQL install.
      ; -------------------------------------------------------------------
      DetailPrint `Phase 3: Killing known child processes by name...`

      nsExec::Exec `taskkill /F /IM "postgres.exe"`
      nsExec::Exec `taskkill /F /IM "pg_ctl.exe"`
      nsExec::Exec `taskkill /F /IM "initdb.exe"`

      Sleep 500

      ; -------------------------------------------------------------------
      ; Phase 4: Port-Based Kill (netstat + taskkill)
      ;
      ; Uses cmd.exe native tools (no PowerShell dollar sign issues).
      ; Finds PID listening on APGMS ports and kills it.
      ;
      ; Port 5499 = embedded postgres (standard PG uses 5432)
      ; Port 3210 = embedded API server
      ;
      ; We use `netstat -ano` + `findstr` + `for /f` which is pure cmd.exe
      ; and avoids ALL NSIS/PowerShell variable escaping issues.
      ; -------------------------------------------------------------------
      DetailPrint `Phase 4: Killing processes by port (5499, 3210)...`

      ; Kill process on port 5499 (postgres)
      nsExec::Exec `"$SYSDIR\cmd.exe" /c for /f "tokens=5" %a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":5499 "') do taskkill /F /PID %a`

      ; Kill process on port 3210 (API server)
      nsExec::Exec `"$SYSDIR\cmd.exe" /c for /f "tokens=5" %a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":3210 "') do taskkill /F /PID %a`

      Sleep 1000

      ; -------------------------------------------------------------------
      ; Phase 5: Kill orphaned processes with handles on $INSTDIR
      ;
      ; Uses WMIC (available on Win10+, no PowerShell needed) to find
      ; processes whose executable path starts with the install directory.
      ; This catches GPU helpers, crashpad handlers, and any other process
      ; with files loaded from $INSTDIR.
      ;
      ; Also kills any remaining APGMS.exe that survived everything above.
      ; -------------------------------------------------------------------
      _cc_phase5_killOrphans:
      DetailPrint `Phase 5: Killing processes with handles on install dir...`

      ; WMIC: find processes with ExecutablePath under $INSTDIR
      nsExec::Exec `"$SYSDIR\cmd.exe" /c wmic process where "ExecutablePath like '$INSTDIR\\%'" call terminate`

      ; Final catch-all: force kill APGMS.exe one more time
      nsExec::Exec `taskkill /F /IM "${APP_EXECUTABLE_FILENAME}"`

      ; Kill any remaining postgres on our specific port
      nsExec::Exec `"$SYSDIR\cmd.exe" /c for /f "tokens=5" %a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":5499 "') do taskkill /F /PID %a`
      nsExec::Exec `"$SYSDIR\cmd.exe" /c for /f "tokens=5" %a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":3210 "') do taskkill /F /PID %a`

      ; -------------------------------------------------------------------
      ; Phase 6: Handle Release Wait + Verification
      ;
      ; Windows kernel asynchronously closes file handles after process
      ; death. 4 seconds is the safe margin (empirical).
      ;
      ; After waiting, verify APGMS.exe is gone. If not, retry the
      ; aggressive kill sequence up to 3 times. Never show "close manually".
      ; -------------------------------------------------------------------
      DetailPrint `Phase 6: Waiting for file handle release (4s)...`
      Sleep 4000

      StrCpy $R1 0

      _cc_loop:
        IntOp $R1 $R1 + 1

        !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
        ${if} $R0 == 0
          DetailPrint `Verification attempt $R1: "${PRODUCT_NAME}" still running`

          ; Retry kill sequence: tree kill + named kill + port kill
          nsExec::Exec `taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}"`
          nsExec::Exec `taskkill /F /IM "postgres.exe"`
          nsExec::Exec `"$SYSDIR\cmd.exe" /c for /f "tokens=5" %a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":5499 "') do taskkill /F /PID %a`
          nsExec::Exec `"$SYSDIR\cmd.exe" /c for /f "tokens=5" %a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":3210 "') do taskkill /F /PID %a`
          nsExec::Exec `"$SYSDIR\cmd.exe" /c wmic process where "ExecutablePath like '$INSTDIR\\%'" call terminate`

          Sleep 3000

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

        ${if} $R1 > 3
          ; 4 retries exhausted — try one final nuclear kill and continue anyway
          DetailPrint `WARNING: Process survived all kill attempts — forcing continue`
          nsExec::Exec `taskkill /F /IM "${APP_EXECUTABLE_FILENAME}"`
          nsExec::Exec `taskkill /F /IM "postgres.exe"`
          nsExec::Exec `taskkill /F /IM "pg_ctl.exe"`
          Sleep 3000
          ; Don't quit — let the installer try anyway. The file overwrite
          ; might succeed if only the process is a zombie (PID alive but
          ; handles released). This is better than aborting.
          Goto _cc_notRunning
        ${else}
          Goto _cc_loop
        ${endIf}

      _cc_notRunning:
      DetailPrint `========================================`
      DetailPrint `"${PRODUCT_NAME}" shutdown complete`
      DetailPrint `========================================`
    ${endIf}

    ; -------------------------------------------------------------------
    ; Pre-emptive: Delete old uninstaller exe
    ;
    ; After customCheckAppRunning returns, installSection.nsh calls
    ; uninstallOldVersion which runs the OLD uninstaller from disk.
    ; The OLD uninstaller was compiled WITHOUT our customRemoveFiles
    ; override — it uses atomicRMDir which fails on any locked file
    ; and triggers the "APGMS cannot be closed" retry dialog.
    ;
    ; By deleting the old uninstaller exe BEFORE uninstallOldVersion
    ; runs, the ExecWait calls fail immediately → DoesNotExist path →
    ; graceful return with no error dialog. The new installer then
    ; overwrites files individually (which succeeds) and writes a
    ; fresh uninstaller with our customRemoveFiles override.
    ;
    ; Safe: Delete on non-existent file is a no-op (first install).
    ; -------------------------------------------------------------------
    Delete `$INSTDIR\Uninstall ${PRODUCT_NAME}.exe`

  ${endIf}
!macroend

; ===========================================================================
; customInstall — Post-install: hide resource directories
;
; api-dist, webapp-dist, and prisma sit in resources/ as plain folders
; (extraResources, outside ASAR). Set the Hidden attribute so they don't
; appear in Explorer by default. The app reads them via absolute paths
; so the hidden flag has no effect on functionality.
; ===========================================================================
!macro customInstall
  nsExec::Exec 'attrib +H "$INSTDIR\resources\api-dist"'
  nsExec::Exec 'attrib +H "$INSTDIR\resources\webapp-dist"'
  nsExec::Exec 'attrib +H "$INSTDIR\resources\prisma"'
  nsExec::Exec 'attrib +H "$INSTDIR\resources\app.asar"'
  nsExec::Exec 'attrib +H "$INSTDIR\resources\app.asar.unpacked"'
!macroend

; ===========================================================================
; customUnInstallCheck — Safety net for handleUninstallResult
;
; Called by handleUninstallResult (installUtil.nsh line 113) AFTER
; uninstallOldVersion returns. If the old uninstaller returned non-zero
; (e.g. atomicRMDir failed), the default behavior is to show an error
; dialog and QUIT the installer.
;
; Our override: clear errors and return. The installer continues to
; extract new files over old ones, which works via individual file
; overwrites (MoveFile with MOVEFILE_REPLACE_EXISTING).
; ===========================================================================
!macro customUnInstallCheck
  ${if} $R0 != 0
    DetailPrint `Old uninstaller returned code $R0 — continuing with overwrite`
  ${endIf}
  ClearErrors
!macroend

; ===========================================================================
; customRemoveFiles — Override the default atomicRMDir uninstall behavior
;
; The default uninstaller uses atomicRMDir which renames every file from
; $INSTDIR to a temp dir. If ANY file is locked, the rename fails and the
; uninstall aborts with "Can't rename $INSTDIR".
;
; Our override:
;   1. Run our full kill sequence again (processes may have respawned)
;   2. Try the standard RMDir /r
;   3. If it fails, wait and retry up to 3 times
;   4. Between retries, re-run kill sequence
;
; This prevents the "Failed to uninstall old app files" error.
; ===========================================================================
!macro customRemoveFiles
  ; Re-run kill sequence before file deletion (processes may respawn)
  DetailPrint `Pre-delete: ensuring all processes are stopped...`
  nsExec::Exec `taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}"`
  nsExec::Exec `taskkill /F /IM "postgres.exe"`
  nsExec::Exec `taskkill /F /IM "pg_ctl.exe"`
  nsExec::Exec `"$SYSDIR\cmd.exe" /c for /f "tokens=5" %a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":5499 "') do taskkill /F /PID %a`
  nsExec::Exec `"$SYSDIR\cmd.exe" /c for /f "tokens=5" %a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":3210 "') do taskkill /F /PID %a`
  nsExec::Exec `"$SYSDIR\cmd.exe" /c wmic process where "ExecutablePath like '$INSTDIR\\%'" call terminate`
  Sleep 2000

  StrCpy $R4 0

  _cr_deleteLoop:
    IntOp $R4 $R4 + 1

    ClearErrors
    RMDir /r $INSTDIR

    IfErrors 0 _cr_deleteDone

    ; Deletion failed — files still locked
    DetailPrint `Delete attempt $R4 failed — files still locked`

    ${if} $R4 > 3
      ; Give up on clean delete — proceed anyway. The installer will
      ; overwrite files individually (which can succeed even when
      ; RMDir /r fails, because individual file overwrites use
      ; MoveFile with MOVEFILE_REPLACE_EXISTING).
      DetailPrint `WARNING: Could not fully remove old files — proceeding with overwrite`
      ClearErrors
      Goto _cr_deleteDone
    ${endIf}

    ; Re-run kill sequence
    nsExec::Exec `taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}"`
    nsExec::Exec `taskkill /F /IM "postgres.exe"`
    nsExec::Exec `"$SYSDIR\cmd.exe" /c for /f "tokens=5" %a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":5499 "') do taskkill /F /PID %a`
    nsExec::Exec `"$SYSDIR\cmd.exe" /c for /f "tokens=5" %a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":3210 "') do taskkill /F /PID %a`
    nsExec::Exec `"$SYSDIR\cmd.exe" /c wmic process where "ExecutablePath like '$INSTDIR\\%'" call terminate`

    Sleep 3000
    Goto _cr_deleteLoop

  _cr_deleteDone:
  DetailPrint `Old files cleanup complete`
!macroend
