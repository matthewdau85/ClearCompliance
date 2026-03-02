// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearCompliance Desktop — Process Manager (Facade)
 *
 * Thin re-export layer over the decomposed lifecycle modules. Maintains
 * full backward compatibility with all pm.* calls in main.js while
 * delegating to specialized sub-modules:
 *
 *   - process-registry.js    — Process tracking, PID file, metadata
 *   - shutdown-controller.js — Orchestrated kill cascade, port ops, verification
 *   - watchdog.js            — Periodic health monitoring
 *   - lifecycle-logger.js    — Structured lifecycle logging
 *
 * Usage in main.js is unchanged:
 *   const pm = require('./lib/process-manager');
 *   pm.register('api-server', apiProcess);
 *   pm.setPidFileDir(USER_DATA);
 *   await pm.killAll(2000);
 */

'use strict';

const registryMod = require('./process-registry');
const shutdownMod = require('./shutdown-controller');
const watchdog = require('./watchdog');
const loggerMod = require('./lifecycle-logger');

/**
 * Wire up the internal logger for all sub-modules.
 * Called once from main.js: pm.setLogger(fn)
 *
 * @param {(msg: string) => void} fn
 */
function setLogger(fn) {
  registryMod.setLog(fn);
  shutdownMod.setLog(fn);
  watchdog.setLog(fn);
  loggerMod.setLogger(fn);
}

module.exports = {
  // ---------------------------------------------------------------------------
  // Registry (process-registry.js)
  // ---------------------------------------------------------------------------
  register:      registryMod.register,
  registerPid:   registryMod.registerPid,
  unregister:    registryMod.unregister,
  snapshot:      registryMod.snapshot,
  getByName:     registryMod.getByName,
  getByPid:      registryMod.getByPid,
  entries:       registryMod.entries,

  // PID file
  setPidFileDir: registryMod.setPidFileDir,
  writePidFile:  registryMod.writePidFile,
  readPidFile:   registryMod.readPidFile,
  removePidFile: registryMod.removePidFile,

  // ---------------------------------------------------------------------------
  // Shutdown (shutdown-controller.js)
  // ---------------------------------------------------------------------------
  shutdown:                shutdownMod.shutdown,
  killPid:                 shutdownMod.killPid,
  killAll:                 shutdownMod.killAll,
  cleanupOrphans:          shutdownMod.cleanupOrphans,
  ensurePortFree:          shutdownMod.ensurePortFree,
  isPortListening:         shutdownMod.isPortListening,
  getPortOwnerPid:         shutdownMod.getPortOwnerPid,
  waitForPortsFree:        shutdownMod.waitForPortsFree,
  verifyCleanState:        shutdownMod.verifyCleanState,
  forceCleanAll:           shutdownMod.forceCleanAll,
  shutdownRunningInstance: shutdownMod.shutdownRunningInstance,

  // ---------------------------------------------------------------------------
  // Watchdog (watchdog.js)
  // ---------------------------------------------------------------------------
  watchdog,

  // ---------------------------------------------------------------------------
  // Logger (lifecycle-logger.js)
  // ---------------------------------------------------------------------------
  createLogger: loggerMod.createLogger,
  getLogPath:   loggerMod.getLogPath,

  // ---------------------------------------------------------------------------
  // Config
  // ---------------------------------------------------------------------------
  setLogger,
};
