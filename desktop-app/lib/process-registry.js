// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearCompliance Desktop — Process Registry
 *
 * Centralized registry for every process spawned by the Electron main process.
 * Each entry tracks full metadata: PID, command, start time, parent PID, and
 * purpose. The registry is persisted to a PID file so that the NSIS installer,
 * --shutdown handler, and crash-recovery logic can locate and kill orphans.
 *
 * Features:
 *   - Register spawned ChildProcess objects (auto-unregister on exit)
 *   - Register external PIDs (e.g. postgres detected via port ownership)
 *   - PID file: JSON file at {userData}/apgms.pid with full process tree
 *   - Snapshot for serialization and diagnostics
 *   - Process existence check (signal 0)
 *
 * Failure modes prevented:
 *   - Orphaned processes after crash: PID file survives crash, enables cleanup
 *   - Lost track of children: every spawn goes through register()
 *   - Stale PID file: overwritten on each lifecycle change, removed on clean exit
 */

'use strict';

const fs = require('fs');
const path = require('path');

/**
 * @typedef {Object} RegistryEntry
 * @property {number}                                   pid       - OS process ID
 * @property {import('child_process').ChildProcess|null} process   - Handle (null for external PIDs)
 * @property {string}                                   name      - Logical name
 * @property {string}                                   command   - Command / binary path
 * @property {string}                                   purpose   - Why this process exists
 * @property {number}                                   parentPid - Parent PID (usually our PID)
 * @property {string}                                   startedAt - ISO timestamp
 */

/** @type {Map<string, RegistryEntry>} */
const _registry = new Map();

/** @type {string|null} */
let _pidFilePath = null;

/** @type {(msg: string) => void} */
let _log = () => {};

// ---------------------------------------------------------------------------
// Logger injection
// ---------------------------------------------------------------------------

/**
 * Set the logger function (called by process-manager facade).
 * @param {(msg: string) => void} fn
 */
function setLog(fn) {
  _log = fn;
}

// ---------------------------------------------------------------------------
// Registry operations
// ---------------------------------------------------------------------------

/**
 * Register a spawned ChildProcess with full metadata.
 *
 * @param {string} name    - Logical name (e.g. 'api-server')
 * @param {import('child_process').ChildProcess} proc - The spawned process
 * @param {{ command?: string, purpose?: string }} [meta={}]
 */
function register(name, proc, meta = {}) {
  const entry = {
    pid: proc.pid,
    process: proc,
    name,
    command: meta.command || '',
    purpose: meta.purpose || name,
    parentPid: process.pid,
    startedAt: new Date().toISOString(),
  };
  _registry.set(name, entry);
  _log(`Registered child: ${name} (PID=${proc.pid}, purpose=${entry.purpose})`);

  proc.on('exit', (code, signal) => {
    _log(`Child exited: ${name} (PID=${entry.pid}, code=${code}, signal=${signal})`);
    _registry.delete(name);
  });
}

/**
 * Register an external process by PID (not spawned by us).
 * Used for postgres whose ChildProcess handle we don't own.
 *
 * @param {string} name
 * @param {number} pid
 * @param {{ command?: string, purpose?: string }} [meta={}]
 */
function registerPid(name, pid, meta = {}) {
  const entry = {
    pid,
    process: null,
    name,
    command: meta.command || '',
    purpose: meta.purpose || name,
    parentPid: process.pid,
    startedAt: new Date().toISOString(),
  };
  _registry.set(name, entry);
  _log(`Registered external PID: ${name} (PID=${pid}, purpose=${entry.purpose})`);
}

/**
 * Unregister a process by name (without killing it).
 * @param {string} name
 */
function unregister(name) {
  if (_registry.has(name)) {
    _log(`Unregistered: ${name}`);
    _registry.delete(name);
  }
}

/**
 * Get a registry entry by name.
 * @param {string} name
 * @returns {RegistryEntry|undefined}
 */
function getByName(name) {
  return _registry.get(name);
}

/**
 * Get a registry entry by PID.
 * @param {number} pid
 * @returns {RegistryEntry|undefined}
 */
function getByPid(pid) {
  for (const entry of _registry.values()) {
    if (entry.pid === pid) return entry;
  }
  return undefined;
}

/**
 * Get all registered entries as a JSON-serializable snapshot.
 * @returns {{ name: string, pid: number, command: string, purpose: string, parentPid: number, startedAt: string }[]}
 */
function snapshot() {
  return Array.from(_registry.values()).map((e) => ({
    name: e.name,
    pid: e.pid,
    command: e.command,
    purpose: e.purpose,
    parentPid: e.parentPid,
    startedAt: e.startedAt,
  }));
}

/**
 * Get all raw registry entries (for shutdown-controller).
 * @returns {RegistryEntry[]}
 */
function entries() {
  return Array.from(_registry.values());
}

/**
 * Clear all entries (after killAll).
 */
function clear() {
  _registry.clear();
}

/**
 * Check if a process with the given PID is alive.
 * @param {number} pid
 * @returns {boolean}
 */
function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// PID File Management
// ---------------------------------------------------------------------------

/**
 * Set the directory for the PID file. Must be called once at startup.
 * @param {string} userDataDir - Electron's app.getPath('userData')
 */
function setPidFileDir(userDataDir) {
  _pidFilePath = path.join(userDataDir, 'apgms.pid');
}

/**
 * Write the current process tree to the PID file.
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
    _log(`PID file written: ${_pidFilePath} (main=${process.pid}, children=${data.children.length})`);
  } catch (err) {
    _log(`PID file write failed: ${err.message}`);
  }
}

/**
 * Read the PID file from a previous (or current) session.
 * @returns {{ main: number, startedAt: string, children: { name: string, pid: number, command: string, purpose: string }[] } | null}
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
      _log('PID file removed');
    }
  } catch {
    // Best effort
  }
}

module.exports = {
  setLog,
  register,
  registerPid,
  unregister,
  getByName,
  getByPid,
  snapshot,
  entries,
  clear,
  isAlive,
  setPidFileDir,
  writePidFile,
  readPidFile,
  removePidFile,
};
