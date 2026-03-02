// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearCompliance Desktop — Shutdown Controller
 *
 * Orchestrated multi-phase shutdown with deterministic process termination.
 * Handles the full lifecycle from graceful SIGTERM cascade through to nuclear
 * force-kill and post-shutdown verification.
 *
 * Shutdown phases:
 *   1. Close all BrowserWindows (release renderer/GPU/WebView2 handles)
 *   2. SIGTERM all registered children (parallel)
 *   3. Wait grace period
 *   4. SIGKILL survivors (parallel)
 *   5. Stop embedded postgres via library
 *   6. Port-based kill fallback (catch detached postgres)
 *   7. Verify clean state
 *   8. Force clean nuclear option if verification fails
 *
 * Failure modes prevented:
 *   - Orphaned postgres (detached from process tree) → port-based kill
 *   - Hung API server → SIGKILL after grace period
 *   - GPU/renderer holding file handles → BrowserWindow.destroy() first
 *   - Partial shutdown → verification + retry
 *   - Stale processes from crashed sessions → orphan cleanup on startup
 */

'use strict';

const { execSync } = require('child_process');
const net = require('net');
const registry = require('./process-registry');

/** @type {(msg: string) => void} */
let _log = () => {};

/**
 * Set the logger function.
 * @param {(msg: string) => void} fn
 */
function setLog(fn) {
  _log = fn;
}

// ---------------------------------------------------------------------------
// Core: Orchestrated Shutdown
// ---------------------------------------------------------------------------

/**
 * Perform a full orchestrated shutdown of all APGMS processes.
 *
 * @param {Object} options
 * @param {import('electron').BrowserWindow} [options.BrowserWindow] - Electron BrowserWindow class
 * @param {Object|null}  [options.embeddedPg]   - embedded-postgres instance
 * @param {boolean}      [options.weStartedPg]  - true if this instance started PG
 * @param {number[]}     [options.ports]         - Ports to verify free [5499, 3210]
 * @param {number}       [options.graceMs]       - Grace period before SIGKILL (default 2000)
 * @returns {Promise<{ clean: boolean, issues: string[], killed: string[] }>}
 */
async function shutdown(options = {}) {
  const {
    BrowserWindow = null,
    embeddedPg = null,
    weStartedPg = false,
    ports = [5499, 3210],
    graceMs = 2000,
  } = options;

  const killed = [];

  _log('=== Shutdown sequence started ===');

  // Phase 1: Close all BrowserWindows
  if (BrowserWindow) {
    const windows = BrowserWindow.getAllWindows();
    if (windows.length > 0) {
      _log(`Phase 1: Closing ${windows.length} window(s)`);
      windows.forEach((w) => {
        try { w.destroy(); } catch { /* already destroyed */ }
      });
    }
  }

  // Phase 2: SIGTERM all registered children
  const entries = registry.entries();
  if (entries.length > 0) {
    _log(`Phase 2: SIGTERM → ${entries.map((e) => e.name).join(', ')}`);
    for (const entry of entries) {
      if (!entry.pid || !registry.isAlive(entry.pid)) continue;

      if (entry.process && !entry.process.killed) {
        try { entry.process.kill('SIGTERM'); } catch { /* dead */ }
      }
      if (process.platform === 'win32') {
        _safeExec(`taskkill /T /PID ${entry.pid}`);
      } else if (!entry.process) {
        _safeKill(entry.pid, 'SIGTERM');
      }
    }
  }

  // Phase 3: Grace period
  _log(`Phase 3: Waiting ${graceMs}ms grace period`);
  await _sleep(graceMs);

  // Phase 4: SIGKILL survivors
  for (const entry of entries) {
    if (!entry.pid || !registry.isAlive(entry.pid)) continue;

    _log(`Phase 4: SIGKILL → ${entry.name} (PID=${entry.pid})`);
    if (process.platform === 'win32') {
      _safeExec(`taskkill /F /T /PID ${entry.pid}`);
    } else {
      _safeKill(entry.pid, 'SIGKILL');
    }
    killed.push(entry.name);
  }

  await _sleep(500);

  // Phase 5: Stop embedded PostgreSQL via library
  if (embeddedPg && weStartedPg) {
    try {
      _log('Phase 5: Stopping embedded PostgreSQL via library');
      await Promise.race([
        embeddedPg.stop(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('pg stop timeout')), 5000)),
      ]);
      _log('Phase 5: PostgreSQL stopped');
    } catch {
      _log('Phase 5: PostgreSQL library stop failed — falling back to port kill');
      await ensurePortFree(ports[0], 'postgres-fallback');
    }
  }

  // Phase 6: Port-based kill fallback
  _log('Phase 6: Port-based kill (catch detached processes)');
  for (const port of ports) {
    const ownerPid = await getPortOwnerPid(port);
    if (ownerPid && ownerPid !== process.pid) {
      _log(`  Killing port ${port} owner (PID=${ownerPid})`);
      await killPid(ownerPid, `port-fallback:${port}`, 1500);
      killed.push(`port:${port}`);
    }
  }

  // Phase 7: Verify clean state
  _log('Phase 7: Verifying clean state');
  let state = await verifyCleanState(ports);

  // Phase 8: Nuclear option if still dirty
  if (!state.clean) {
    _log(`Phase 8: Verification failed (${state.issues.join('; ')}), running nuclear cleanup`);
    state = await forceCleanAll(ports);
  }

  registry.clear();

  _log(`=== Shutdown complete: ${state.clean ? 'CLEAN' : 'DIRTY'} ===`);
  return { clean: state.clean, issues: state.issues, killed };
}

// ---------------------------------------------------------------------------
// Single-Process Kill
// ---------------------------------------------------------------------------

/**
 * Kill a single process with escalation.
 *
 * @param {number} pid
 * @param {string} label
 * @param {number} [graceMs=2000]
 * @returns {Promise<boolean>}
 */
async function killPid(pid, label, graceMs = 2000) {
  if (!pid || !registry.isAlive(pid)) {
    _log(`Kill skipped — ${label} (PID=${pid}) not alive`);
    return false;
  }

  _log(`Kill phase 1 (graceful): ${label} PID=${pid}`);

  if (process.platform === 'win32') {
    _safeExec(`taskkill /T /PID ${pid}`);
  } else {
    _safeKill(pid, 'SIGTERM');
  }

  await _sleep(graceMs);

  if (!registry.isAlive(pid)) {
    _log(`Kill success (graceful): ${label} PID=${pid}`);
    return true;
  }

  _log(`Kill phase 2 (force): ${label} PID=${pid}`);

  if (process.platform === 'win32') {
    _safeExec(`taskkill /F /T /PID ${pid}`);
  } else {
    _safeKill(pid, 'SIGKILL');
  }

  await _sleep(500);

  const dead = !registry.isAlive(pid);
  _log(`Kill ${dead ? 'success' : 'FAILED'} (force): ${label} PID=${pid}`);
  return dead;
}

/**
 * Kill all registered children with escalation.
 * @param {number} [graceMs=2000]
 * @returns {Promise<void>}
 */
async function killAll(graceMs = 2000) {
  const entries = registry.entries();
  if (entries.length === 0) {
    _log('killAll: no registered children');
    return;
  }

  _log(`killAll: terminating ${entries.length} children: ${entries.map((e) => e.name).join(', ')}`);

  // SIGTERM all
  for (const entry of entries) {
    if (!entry.pid || !registry.isAlive(entry.pid)) continue;
    if (entry.process && !entry.process.killed) {
      try { entry.process.kill('SIGTERM'); } catch { /* dead */ }
    }
    if (process.platform === 'win32') {
      _safeExec(`taskkill /T /PID ${entry.pid}`);
    } else if (!entry.process) {
      _safeKill(entry.pid, 'SIGTERM');
    }
  }

  await _sleep(graceMs);

  // SIGKILL survivors
  for (const entry of entries) {
    if (!entry.pid || !registry.isAlive(entry.pid)) continue;
    _log(`  SIGKILL → ${entry.name} (PID=${entry.pid})`);
    if (process.platform === 'win32') {
      _safeExec(`taskkill /F /T /PID ${entry.pid}`);
    } else {
      _safeKill(entry.pid, 'SIGKILL');
    }
  }

  await _sleep(500);

  for (const entry of entries) {
    if (entry.pid && registry.isAlive(entry.pid)) {
      _log(`  WARNING: ${entry.name} (PID=${entry.pid}) still alive after SIGKILL`);
    }
  }

  registry.clear();
  _log('killAll: complete');
}

// ---------------------------------------------------------------------------
// Port Operations
// ---------------------------------------------------------------------------

/**
 * Kill owner of a port and ensure it becomes free.
 * @param {number} port
 * @param {string} [label='unknown']
 * @returns {Promise<boolean>}
 */
async function ensurePortFree(port, label = 'unknown') {
  const ownerPid = await getPortOwnerPid(port);
  if (!ownerPid) {
    _log(`Port ${port} (${label}) is free`);
    return true;
  }
  if (ownerPid === process.pid) {
    _log(`Port ${port} (${label}) is owned by us`);
    return true;
  }

  _log(`Port ${port} (${label}) held by PID=${ownerPid} — killing`);
  const killed = await killPid(ownerPid, `port-conflict:${label}`, 2000);

  if (killed) {
    await _sleep(1000);
    return true;
  }

  _log(`WARNING: Could not free port ${port}`);
  return false;
}

/**
 * Probe whether a port is listening.
 * @param {number} port
 * @param {string} [host='127.0.0.1']
 * @param {number} [timeoutMs=1500]
 * @returns {Promise<boolean>}
 */
function isPortListening(port, host = '127.0.0.1', timeoutMs = 1500) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    function done(result) {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    }

    socket.setTimeout(timeoutMs);
    socket.on('connect', () => done(true));
    socket.on('timeout', () => done(false));
    socket.on('error', () => done(false));
    socket.connect(port, host);
  });
}

/**
 * Get the PID of the process listening on a given port.
 * @param {number} port
 * @returns {Promise<number|null>}
 */
async function getPortOwnerPid(port) {
  const listening = await isPortListening(port);
  if (!listening) return null;

  try {
    if (process.platform === 'win32') {
      const out = execSync(
        `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command ` +
        `"(Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue).OwningProcess"`,
        { encoding: 'utf8', timeout: 5000, stdio: ['pipe', 'pipe', 'pipe'] },
      ).trim();
      const pid = parseInt(out, 10);
      return pid > 0 ? pid : null;
    } else {
      const out = execSync(`lsof -ti :${port}`, {
        encoding: 'utf8',
        timeout: 5000,
        stdio: ['pipe', 'pipe', 'pipe'],
      }).trim();
      const pid = parseInt(out.split('\n')[0], 10);
      return pid > 0 ? pid : null;
    }
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Verification
// ---------------------------------------------------------------------------

/**
 * Poll until all ports are free or timeout.
 * @param {number[]} ports
 * @param {number} timeoutMs
 * @param {number} [intervalMs=500]
 * @returns {Promise<boolean>}
 */
async function waitForPortsFree(ports, timeoutMs, intervalMs = 500) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    let allFree = true;
    for (const port of ports) {
      if (await isPortListening(port, '127.0.0.1', 500)) {
        allFree = false;
        break;
      }
    }
    if (allFree) {
      _log(`waitForPortsFree: all ports [${ports.join(',')}] are free`);
      return true;
    }
    await _sleep(intervalMs);
  }

  for (const port of ports) {
    if (await isPortListening(port, '127.0.0.1', 500)) {
      _log(`waitForPortsFree: port ${port} still occupied after ${timeoutMs}ms`);
    }
  }
  return false;
}

/**
 * Verify system is in a clean state.
 * @param {number[]} [ports=[5499, 3210]]
 * @returns {Promise<{ clean: boolean, issues: string[] }>}
 */
async function verifyCleanState(ports = [5499, 3210]) {
  const issues = [];

  for (const port of ports) {
    if (await isPortListening(port, '127.0.0.1', 500)) {
      const ownerPid = await getPortOwnerPid(port);
      issues.push(`Port ${port} still bound (PID=${ownerPid || 'unknown'})`);
    }
  }

  const prev = registry.readPidFile();
  if (prev) {
    if (prev.main && registry.isAlive(prev.main)) {
      issues.push(`Main process still alive (PID=${prev.main})`);
    }
    if (prev.children) {
      for (const child of prev.children) {
        if (child.pid && registry.isAlive(child.pid)) {
          issues.push(`Child ${child.name} still alive (PID=${child.pid})`);
        }
      }
    }
  }

  const clean = issues.length === 0;
  _log(`verifyCleanState: ${clean ? 'CLEAN' : `DIRTY — ${issues.join('; ')}`}`);
  return { clean, issues };
}

// ---------------------------------------------------------------------------
// Nuclear: Force Clean All
// ---------------------------------------------------------------------------

/**
 * Aggressively kill everything APGMS-related. Last resort.
 * @param {number[]} [ports=[5499, 3210]]
 * @returns {Promise<{ clean: boolean, issues: string[] }>}
 */
async function forceCleanAll(ports = [5499, 3210]) {
  _log('forceCleanAll: beginning nuclear cleanup');

  // Kill all APGMS.exe processes except ourselves
  if (process.platform === 'win32') {
    _safeExec(`taskkill /F /T /IM "APGMS.exe" /FI "PID ne ${process.pid}"`);
    await _sleep(1000);
  }

  // Kill by port
  for (const port of ports) {
    const ownerPid = await getPortOwnerPid(port);
    if (ownerPid && ownerPid !== process.pid) {
      _log(`  forceCleanAll: killing port ${port} owner (PID=${ownerPid})`);
      await killPid(ownerPid, `force-clean:port-${port}`, 1500);
    }
  }

  // PowerShell port kill (catches processes that resist taskkill)
  if (process.platform === 'win32') {
    for (const port of ports) {
      _safeExec(
        `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command ` +
        `"$p = Get-NetTCPConnection -LocalPort ${port} -State Listen -EA SilentlyContinue; ` +
        `if ($p) { Stop-Process -Id $p.OwningProcess -Force -EA SilentlyContinue }"`,
      );
    }
  }

  // Wait for Windows handle release
  await _sleep(2000);

  const state = await verifyCleanState(ports);
  _log(`forceCleanAll: ${state.clean ? 'SUCCESS' : `INCOMPLETE — ${state.issues.join('; ')}`}`);
  return state;
}

// ---------------------------------------------------------------------------
// Orphan Cleanup
// ---------------------------------------------------------------------------

/**
 * Kill orphaned processes from a previous crashed session.
 * @param {number[]} [ports=[5499, 3210]]
 * @returns {Promise<number>}
 */
async function cleanupOrphans(ports = [5499, 3210]) {
  let killed = 0;

  const prev = registry.readPidFile();
  if (prev) {
    _log(`Orphan cleanup: found PID file from ${prev.startedAt} (main PID=${prev.main})`);

    if (prev.children && Array.isArray(prev.children)) {
      for (const child of prev.children) {
        if (child.pid && child.pid !== process.pid && registry.isAlive(child.pid)) {
          _log(`  Killing orphan child: ${child.name} (PID=${child.pid})`);
          await killPid(child.pid, `orphan:${child.name}`, 1500);
          killed++;
        }
      }
    }

    if (prev.main && prev.main !== process.pid && registry.isAlive(prev.main)) {
      _log(`  Killing orphan main process (PID=${prev.main})`);
      await killPid(prev.main, 'orphan:main', 1500);
      killed++;
    }
  }

  for (const port of ports) {
    const ownerPid = await getPortOwnerPid(port);
    if (ownerPid && ownerPid !== process.pid) {
      _log(`  Killing port ${port} owner (PID=${ownerPid})`);
      await killPid(ownerPid, `port:${port}`, 1500);
      killed++;
    }
  }

  if (process.platform === 'win32') {
    _safeExec(`taskkill /F /T /IM "APGMS.exe" /FI "PID ne ${process.pid}"`);
  }

  if (killed > 0) {
    _log(`Orphan cleanup: killed ${killed} process(es)`);
    await _sleep(1000);
  } else {
    _log('Orphan cleanup: no orphans found');
  }

  return killed;
}

// ---------------------------------------------------------------------------
// Shutdown Running Instance (for --shutdown CLI)
// ---------------------------------------------------------------------------

/**
 * Force-kill the running APGMS instance. Called as fallback when IPC fails.
 * @param {string} userDataDir
 * @returns {Promise<number>} exit code (0 = success)
 */
async function shutdownRunningInstance(userDataDir) {
  registry.setPidFileDir(userDataDir);

  _log('shutdownRunningInstance: starting force shutdown');
  const prev = registry.readPidFile();

  if (prev) {
    _log(`  Found PID file: main=${prev.main}, children=${JSON.stringify(prev.children)}`);

    if (prev.children && Array.isArray(prev.children)) {
      for (const child of prev.children) {
        if (child.pid && registry.isAlive(child.pid)) {
          _log(`  Killing ${child.name} (PID=${child.pid})`);
          await killPid(child.pid, child.name, 2000);
        }
      }
    }

    if (prev.main && registry.isAlive(prev.main)) {
      _log(`  Killing main process (PID=${prev.main})`);
      await killPid(prev.main, 'main', 2000);
    }
  } else {
    _log('  No PID file found');
  }

  const state = await forceCleanAll([5499, 3210]);
  registry.removePidFile();

  if (state.clean) {
    _log('shutdownRunningInstance: SUCCESS');
    return 0;
  } else {
    _log(`shutdownRunningInstance: INCOMPLETE — ${state.issues.join('; ')}`);
    return 1;
  }
}

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

function _sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function _safeKill(pid, signal) {
  try {
    process.kill(pid, signal);
  } catch {
    // Already dead
  }
}

function _safeExec(cmd) {
  try {
    execSync(cmd, { stdio: 'ignore', timeout: 10000 });
  } catch {
    // Best effort
  }
}

module.exports = {
  setLog,
  shutdown,
  killPid,
  killAll,
  ensurePortFree,
  isPortListening,
  getPortOwnerPid,
  waitForPortsFree,
  verifyCleanState,
  forceCleanAll,
  cleanupOrphans,
  shutdownRunningInstance,
};
