/**
 * ClearCompliance Desktop — Process Lifecycle Manager
 *
 * Centralized registry for all child processes spawned by the Electron main
 * process. Provides:
 *
 *   - Spawn tracking: every child process is registered with its PID, name,
 *     and start time.
 *   - Escalated shutdown: SIGTERM → grace period → SIGKILL, with verification.
 *   - PID file: writes the main process PID + all child PIDs to disk so the
 *     NSIS installer and --shutdown flag can locate and signal them.
 *   - Orphan detection: finds stale APGMS / postgres / node processes from
 *     previous crashed sessions and terminates them.
 *   - Port-owner kill: identifies the process listening on a port and kills it.
 *   - Shutdown verification: polls until all ports are free and all processes
 *     are dead before declaring success.
 *   - IPC-aware shutdown: uses Electron's single-instance lock to signal the
 *     running instance via second-instance event, with force-kill fallback.
 *
 * All methods are synchronous-safe or return Promises. No external dependencies
 * beyond Node.js built-ins.
 */

'use strict';

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const net = require('net');

// ---------------------------------------------------------------------------
// Process Registry
// ---------------------------------------------------------------------------

/**
 * @typedef {{ pid: number, process: import('child_process').ChildProcess|null, name: string, startedAt: string }} RegistryEntry
 */

/** @type {Map<string, RegistryEntry>} */
const registry = new Map();

/**
 * Register a spawned child process in the global registry.
 * The process is auto-unregistered when it exits.
 *
 * @param {string} name   - Logical name (e.g. 'postgres', 'api-server')
 * @param {import('child_process').ChildProcess} proc - The spawned process
 */
function register(name, proc) {
  const entry = {
    pid: proc.pid,
    process: proc,
    name,
    startedAt: new Date().toISOString(),
  };
  registry.set(name, entry);
  log(`Registered child: ${name} (PID=${proc.pid})`);

  proc.on('exit', (code, signal) => {
    log(`Child exited: ${name} (PID=${entry.pid}, code=${code}, signal=${signal})`);
    registry.delete(name);
  });
}

/**
 * Register an external process by PID (not spawned by us).
 * Used for postgres whose ChildProcess handle we don't own.
 *
 * @param {string} name
 * @param {number} pid
 */
function registerPid(name, pid) {
  const entry = {
    pid,
    process: null,
    name,
    startedAt: new Date().toISOString(),
  };
  registry.set(name, entry);
  log(`Registered external PID: ${name} (PID=${pid})`);
}

/**
 * Unregister a child process by name (without killing it).
 * @param {string} name
 */
function unregister(name) {
  if (registry.has(name)) {
    log(`Unregistered child: ${name}`);
    registry.delete(name);
  }
}

/**
 * Get a snapshot of all registered processes.
 * @returns {{ name: string, pid: number, startedAt: string }[]}
 */
function snapshot() {
  return Array.from(registry.values()).map((e) => ({
    name: e.name,
    pid: e.pid,
    startedAt: e.startedAt,
  }));
}

// ---------------------------------------------------------------------------
// Escalated Kill — SIGTERM → wait → SIGKILL
// ---------------------------------------------------------------------------

/**
 * Kill a single process with escalation.
 * Phase 1: SIGTERM (or taskkill on Windows).
 * Phase 2: Wait graceMs.
 * Phase 3: SIGKILL (or taskkill /F on Windows) if still alive.
 *
 * @param {number} pid
 * @param {string} label - For logging
 * @param {number} [graceMs=2000]
 * @returns {Promise<boolean>} true if process was terminated
 */
async function killPid(pid, label, graceMs = 2000) {
  if (!pid || !isProcessAlive(pid)) {
    log(`Kill skipped — ${label} (PID=${pid}) not alive`);
    return false;
  }

  log(`Kill phase 1 (graceful): ${label} PID=${pid}`);

  if (process.platform === 'win32') {
    // /T kills the process tree (cmd.exe → node.exe children)
    safeExec(`taskkill /T /PID ${pid}`);
  } else {
    safeKill(pid, 'SIGTERM');
  }

  await sleep(graceMs);

  if (!isProcessAlive(pid)) {
    log(`Kill success (graceful): ${label} PID=${pid}`);
    return true;
  }

  // Phase 2: force kill
  log(`Kill phase 2 (force): ${label} PID=${pid} survived SIGTERM`);

  if (process.platform === 'win32') {
    safeExec(`taskkill /F /T /PID ${pid}`);
  } else {
    safeKill(pid, 'SIGKILL');
  }

  await sleep(500);

  const dead = !isProcessAlive(pid);
  log(`Kill ${dead ? 'success' : 'FAILED'} (force): ${label} PID=${pid}`);
  return dead;
}

/**
 * Kill all registered child processes with escalation.
 * Phase 1: SIGTERM all.
 * Phase 2: Wait graceMs.
 * Phase 3: SIGKILL survivors.
 * Phase 4: Verify all dead.
 *
 * @param {number} [graceMs=2000]
 * @returns {Promise<void>}
 */
async function killAll(graceMs = 2000) {
  const entries = Array.from(registry.entries());
  if (entries.length === 0) {
    log('killAll: no registered children');
    return;
  }

  log(`killAll: terminating ${entries.length} children: ${entries.map(([n]) => n).join(', ')}`);

  // Phase 1: Send SIGTERM to all
  for (const [name, entry] of entries) {
    if (!entry.pid || !isProcessAlive(entry.pid)) continue;

    log(`  SIGTERM → ${name} (PID=${entry.pid})`);
    if (entry.process && !entry.process.killed) {
      // Use ChildProcess.kill for processes we own
      try { entry.process.kill('SIGTERM'); } catch { /* already dead */ }
    }
    if (process.platform === 'win32') {
      safeExec(`taskkill /T /PID ${entry.pid}`);
    } else if (!entry.process) {
      safeKill(entry.pid, 'SIGTERM');
    }
  }

  await sleep(graceMs);

  // Phase 2: SIGKILL survivors
  for (const [name, entry] of entries) {
    if (!entry.pid || !isProcessAlive(entry.pid)) continue;

    log(`  SIGKILL → ${name} (PID=${entry.pid}) — survived grace period`);
    if (process.platform === 'win32') {
      safeExec(`taskkill /F /T /PID ${entry.pid}`);
    } else {
      safeKill(entry.pid, 'SIGKILL');
    }
  }

  await sleep(500);

  // Verify
  for (const [name, entry] of entries) {
    if (entry.pid && isProcessAlive(entry.pid)) {
      log(`  WARNING: ${name} (PID=${entry.pid}) still alive after SIGKILL`);
    }
  }

  registry.clear();
  log('killAll: complete');
}

// ---------------------------------------------------------------------------
// PID File Management
// ---------------------------------------------------------------------------

let _pidFilePath = null;

/**
 * Set the PID file directory. Must be called once at startup.
 * @param {string} userDataDir - Electron's app.getPath('userData')
 */
function setPidFileDir(userDataDir) {
  _pidFilePath = path.join(userDataDir, 'apgms.pid');
}

/**
 * Write the current process PID + child PIDs to the PID file.
 * Called at each lifecycle stage so the file always reflects current state.
 */
function writePidFile() {
  if (!_pidFilePath) return;
  const data = {
    main: process.pid,
    startedAt: new Date().toISOString(),
    children: snapshot(),
  };
  try {
    fs.writeFileSync(_pidFilePath, JSON.stringify(data, null, 2));
    log(`PID file written: ${_pidFilePath} (main=${process.pid}, children=${data.children.length})`);
  } catch (err) {
    log(`PID file write failed: ${err.message}`);
  }
}

/**
 * Read the PID file from a previous session.
 * @returns {{ main: number, startedAt: string, children: { name: string, pid: number }[] } | null}
 */
function readPidFile() {
  if (!_pidFilePath) return null;
  try {
    const raw = fs.readFileSync(_pidFilePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Remove the PID file on clean shutdown.
 */
function removePidFile() {
  if (!_pidFilePath) return;
  try {
    if (fs.existsSync(_pidFilePath)) {
      fs.rmSync(_pidFilePath);
      log('PID file removed');
    }
  } catch {
    // Best effort
  }
}

// ---------------------------------------------------------------------------
// Orphan Cleanup
// ---------------------------------------------------------------------------

/**
 * Kill orphaned processes from a previous crashed APGMS session.
 *
 * Strategy:
 *   1. Read the PID file from the previous session.
 *   2. Kill any child PIDs that are still alive.
 *   3. Kill the main PID if still alive.
 *   4. Kill any process listening on APGMS-specific ports.
 *   5. On Windows, kill any APGMS.exe processes (except ourselves).
 *
 * @param {number[]} [ports=[5499, 3210]]
 * @returns {Promise<number>} Number of processes killed
 */
async function cleanupOrphans(ports = [5499, 3210]) {
  let killed = 0;

  // Phase 1: Kill processes from PID file
  const prev = readPidFile();
  if (prev) {
    log(`Orphan cleanup: found PID file from ${prev.startedAt} (main PID=${prev.main})`);

    // Kill children first (postgres, api-server)
    if (prev.children && Array.isArray(prev.children)) {
      for (const child of prev.children) {
        if (child.pid && child.pid !== process.pid && isProcessAlive(child.pid)) {
          log(`  Killing orphan child: ${child.name} (PID=${child.pid})`);
          await killPid(child.pid, `orphan:${child.name}`, 1500);
          killed++;
        }
      }
    }

    // Kill main process
    if (prev.main && prev.main !== process.pid && isProcessAlive(prev.main)) {
      log(`  Killing orphan main process (PID=${prev.main})`);
      await killPid(prev.main, 'orphan:main', 1500);
      killed++;
    }
  }

  // Phase 2: Kill anything still listening on APGMS ports
  for (const port of ports) {
    const ownerPid = await getPortOwnerPid(port);
    if (ownerPid && ownerPid !== process.pid) {
      log(`  Killing port ${port} owner (PID=${ownerPid})`);
      await killPid(ownerPid, `port:${port}`, 1500);
      killed++;
    }
  }

  // Phase 3: On Windows, kill any remaining APGMS.exe (except ourselves)
  if (process.platform === 'win32') {
    safeExec(`taskkill /F /T /IM "APGMS.exe" /FI "PID ne ${process.pid}"`);
  }

  if (killed > 0) {
    log(`Orphan cleanup: killed ${killed} process(es)`);
    await sleep(1000);
  } else {
    log('Orphan cleanup: no orphans found');
  }

  return killed;
}

// ---------------------------------------------------------------------------
// Port Operations
// ---------------------------------------------------------------------------

/**
 * Check if a port is in use. If so, find the owner PID and kill it.
 * @param {number} port
 * @param {string} [label='unknown']
 * @returns {Promise<boolean>} true if port is free
 */
async function ensurePortFree(port, label = 'unknown') {
  const ownerPid = await getPortOwnerPid(port);
  if (!ownerPid) {
    log(`Port ${port} (${label}) is free`);
    return true;
  }

  if (ownerPid === process.pid) {
    log(`Port ${port} (${label}) is owned by us (PID=${process.pid})`);
    return true;
  }

  log(`Port ${port} (${label}) is held by PID=${ownerPid} — killing`);
  const killed = await killPid(ownerPid, `port-conflict:${label}`, 2000);

  if (killed) {
    await sleep(1000);
    return true;
  }

  log(`WARNING: Could not free port ${port} — PID=${ownerPid} survived force kill`);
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
// Shutdown Verification
// ---------------------------------------------------------------------------

/**
 * Poll until all specified ports are free OR timeout expires.
 *
 * @param {number[]} ports
 * @param {number} timeoutMs - Total time to wait
 * @param {number} [intervalMs=500] - Poll interval
 * @returns {Promise<boolean>} true if all ports free before timeout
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
      log(`waitForPortsFree: all ports [${ports.join(',')}] are free`);
      return true;
    }

    await sleep(intervalMs);
  }

  // Log which ports are still occupied
  for (const port of ports) {
    if (await isPortListening(port, '127.0.0.1', 500)) {
      log(`waitForPortsFree: port ${port} still occupied after ${timeoutMs}ms`);
    }
  }

  return false;
}

/**
 * Verify that the system is in a clean state: no APGMS processes running,
 * no ports bound. Returns a diagnostic object.
 *
 * @param {number[]} [ports=[5499, 3210]]
 * @returns {Promise<{ clean: boolean, issues: string[] }>}
 */
async function verifyCleanState(ports = [5499, 3210]) {
  const issues = [];

  // Check ports
  for (const port of ports) {
    if (await isPortListening(port, '127.0.0.1', 500)) {
      const ownerPid = await getPortOwnerPid(port);
      issues.push(`Port ${port} still bound (PID=${ownerPid || 'unknown'})`);
    }
  }

  // Check PID file
  const prev = readPidFile();
  if (prev) {
    if (prev.main && isProcessAlive(prev.main)) {
      issues.push(`Main process still alive (PID=${prev.main})`);
    }
    if (prev.children) {
      for (const child of prev.children) {
        if (child.pid && isProcessAlive(child.pid)) {
          issues.push(`Child ${child.name} still alive (PID=${child.pid})`);
        }
      }
    }
  }

  const clean = issues.length === 0;
  log(`verifyCleanState: ${clean ? 'CLEAN' : `DIRTY — ${issues.join('; ')}`}`);
  return { clean, issues };
}

// ---------------------------------------------------------------------------
// Force Clean All — nuclear option for installer shutdown
// ---------------------------------------------------------------------------

/**
 * Aggressively kill everything APGMS-related.
 * Used as a last resort when graceful shutdown and PID-based kill both fail.
 *
 * Strategy (Windows):
 *   1. taskkill /F /T /IM APGMS.exe (kills entire process tree)
 *   2. Kill by port 5499 (postgres)
 *   3. Kill by port 3210 (API server)
 *   4. Wait for handle release
 *   5. Verify
 *
 * @param {number[]} [ports=[5499, 3210]]
 * @returns {Promise<{ clean: boolean, issues: string[] }>}
 */
async function forceCleanAll(ports = [5499, 3210]) {
  log('forceCleanAll: beginning nuclear cleanup');

  // Step 1: Kill all APGMS.exe processes except ourselves
  if (process.platform === 'win32') {
    safeExec(`taskkill /F /T /IM "APGMS.exe" /FI "PID ne ${process.pid}"`);
    await sleep(1000);
  }

  // Step 2: Kill by port
  for (const port of ports) {
    const ownerPid = await getPortOwnerPid(port);
    if (ownerPid && ownerPid !== process.pid) {
      log(`  forceCleanAll: killing port ${port} owner (PID=${ownerPid})`);
      await killPid(ownerPid, `force-clean:port-${port}`, 1500);
    }
  }

  // Step 3: On Windows, kill any postgres.exe listening on port 5499
  if (process.platform === 'win32') {
    safeExec(
      `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command ` +
      `"$p = Get-NetTCPConnection -LocalPort 5499 -State Listen -EA SilentlyContinue; ` +
      `if ($p) { Stop-Process -Id $p.OwningProcess -Force -EA SilentlyContinue }"`,
    );
    safeExec(
      `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command ` +
      `"$p = Get-NetTCPConnection -LocalPort 3210 -State Listen -EA SilentlyContinue; ` +
      `if ($p) { Stop-Process -Id $p.OwningProcess -Force -EA SilentlyContinue }"`,
    );
  }

  // Step 4: Wait for Windows handle release
  await sleep(2000);

  // Step 5: Verify
  const state = await verifyCleanState(ports);
  log(`forceCleanAll: ${state.clean ? 'SUCCESS' : `INCOMPLETE — ${state.issues.join('; ')}`}`);
  return state;
}

// ---------------------------------------------------------------------------
// --shutdown handler (called by NSIS installer)
// ---------------------------------------------------------------------------

/**
 * Shut down the running APGMS instance. Called when the process is started
 * with --shutdown flag.
 *
 * This function does NOT use Electron's single-instance IPC — that's handled
 * by the caller in main.js. This function is the force-kill fallback.
 *
 * Flow:
 *   1. Read PID file to get main + child PIDs.
 *   2. Kill children (postgres, API server) with escalation.
 *   3. Kill main process with escalation.
 *   4. Kill anything on APGMS ports as fallback.
 *   5. Kill all APGMS.exe by name (Windows).
 *   6. Remove PID file.
 *   7. Verify clean state.
 *
 * @param {string} userDataDir
 * @returns {Promise<number>} exit code (0 = success)
 */
async function shutdownRunningInstance(userDataDir) {
  setPidFileDir(userDataDir);

  log('shutdownRunningInstance: starting force shutdown');
  const prev = readPidFile();

  if (prev) {
    log(`  Found PID file: main=${prev.main}, children=${JSON.stringify(prev.children)}`);

    // Kill children first
    if (prev.children && Array.isArray(prev.children)) {
      for (const child of prev.children) {
        if (child.pid && isProcessAlive(child.pid)) {
          log(`  Killing ${child.name} (PID=${child.pid})...`);
          await killPid(child.pid, child.name, 2000);
        }
      }
    }

    // Kill main
    if (prev.main && isProcessAlive(prev.main)) {
      log(`  Killing main process (PID=${prev.main})...`);
      await killPid(prev.main, 'main', 2000);
    }
  } else {
    log('  No PID file found');
  }

  // Force clean everything as fallback
  const state = await forceCleanAll([5499, 3210]);

  removePidFile();

  if (state.clean) {
    log('shutdownRunningInstance: SUCCESS');
    return 0;
  } else {
    log(`shutdownRunningInstance: INCOMPLETE — ${state.issues.join('; ')}`);
    return 1;
  }
}

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

/** @param {number} ms */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Check if a process with the given PID is alive.
 * @param {number} pid
 * @returns {boolean}
 */
function isProcessAlive(pid) {
  try {
    process.kill(pid, 0); // Signal 0 = existence check
    return true;
  } catch {
    return false;
  }
}

/**
 * Send a signal to a PID, ignoring errors.
 * @param {number} pid
 * @param {string} signal
 */
function safeKill(pid, signal) {
  try {
    process.kill(pid, signal);
  } catch {
    // Already dead
  }
}

/**
 * Execute a command, ignoring errors.
 * @param {string} cmd
 */
function safeExec(cmd) {
  try {
    execSync(cmd, { stdio: 'ignore', timeout: 10000 });
  } catch {
    // Best effort
  }
}

/** @type {(msg: string) => void} */
let _logFn = (msg) => console.log(`[ProcessManager] ${msg}`);

/**
 * Override the default logger.
 * @param {(msg: string) => void} fn
 */
function setLogger(fn) {
  _logFn = fn;
}

function log(msg) {
  _logFn(msg);
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

module.exports = {
  // Registry
  register,
  registerPid,
  unregister,
  snapshot,

  // Kill
  killPid,
  killAll,

  // PID file
  setPidFileDir,
  writePidFile,
  readPidFile,
  removePidFile,

  // Orphan / port
  cleanupOrphans,
  ensurePortFree,
  isPortListening,
  getPortOwnerPid,

  // Verification
  waitForPortsFree,
  verifyCleanState,
  forceCleanAll,

  // Shutdown
  shutdownRunningInstance,

  // Config
  setLogger,
};
