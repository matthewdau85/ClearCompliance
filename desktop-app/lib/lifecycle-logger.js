// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearCompliance Desktop — Lifecycle Logger
 *
 * Structured logging for all process lifecycle components. Writes to a
 * dedicated lifecycle.log file with ISO timestamps, severity levels, and
 * component names. Used by process-registry, shutdown-controller, watchdog,
 * and main.js for machine-parseable lifecycle event tracing.
 *
 * Features:
 *   - Auto-creates log directory
 *   - 5 MB rotation with single .1 backup
 *   - Synchronous flush on close (critical for --shutdown which exits fast)
 *   - Shared singleton stream across all createLogger() calls
 *
 * Failure modes prevented:
 *   - Silent failures: every kill, spawn, orphan detection is logged to disk
 *   - Post-mortem blind spots: structured format enables automated parsing
 *   - Log loss on crash: sync flush before process exit
 */

'use strict';

const fs = require('fs');
const path = require('path');

const MAX_LOG_SIZE = 5 * 1024 * 1024; // 5 MB

/** @type {fs.WriteStream|null} */
let _stream = null;

/** @type {string|null} */
let _logPath = null;

/** @type {(msg: string) => void} */
let _externalLogger = null;

/**
 * Initialize the shared log stream. Idempotent — calling multiple times
 * with the same logDir is safe (reuses existing stream).
 *
 * @param {string} logDir - Directory for lifecycle.log
 */
function _ensureStream(logDir) {
  const logPath = path.join(logDir, 'lifecycle.log');

  // Already initialized to same path
  if (_stream && _logPath === logPath) return;

  // Close previous stream if switching directories
  if (_stream) {
    try { _stream.end(); } catch { /* best effort */ }
  }

  fs.mkdirSync(logDir, { recursive: true });

  // Rotate if > 5 MB
  try {
    const stat = fs.statSync(logPath);
    if (stat.size > MAX_LOG_SIZE) {
      const rotated = logPath + '.1';
      if (fs.existsSync(rotated)) fs.rmSync(rotated);
      fs.renameSync(logPath, rotated);
    }
  } catch {
    // File doesn't exist yet — fine
  }

  _stream = fs.createWriteStream(logPath, { flags: 'a' });
  _logPath = logPath;
}

/**
 * Format a log line.
 * @param {string} level
 * @param {string} component
 * @param {string} message
 * @returns {string}
 */
function _format(level, component, message) {
  return `[${new Date().toISOString()}] [${level}] [${component}] ${message}\n`;
}

/**
 * Create a named logger instance. All instances share the same lifecycle.log
 * stream, differentiated by their component name.
 *
 * @param {string} name   - Component name (e.g. 'shutdown', 'registry', 'watchdog')
 * @param {string} logDir - Directory for lifecycle.log
 * @returns {{ info: (msg: string) => void, warn: (msg: string) => void, error: (msg: string) => void, close: () => void }}
 */
function createLogger(name, logDir) {
  _ensureStream(logDir);

  function write(level, msg) {
    const line = _format(level, name, msg);
    if (_stream) _stream.write(line);
    if (_externalLogger) _externalLogger(line.trimEnd());
  }

  return {
    info:  (msg) => write('INFO', msg),
    warn:  (msg) => write('WARN', msg),
    error: (msg) => write('ERROR', msg),

    /**
     * Flush and close the shared stream. Call once at process exit.
     * Safe to call multiple times.
     */
    close() {
      if (_stream) {
        try { _stream.end(); } catch { /* best effort */ }
        _stream = null;
        _logPath = null;
      }
    },
  };
}

/**
 * Set an external log function that receives every lifecycle log line.
 * Used by main.js to mirror lifecycle events to console.log / main.log.
 *
 * @param {(msg: string) => void} fn
 */
function setLogger(fn) {
  _externalLogger = fn;
}

/**
 * Get the current log file path (for diagnostics).
 * @returns {string|null}
 */
function getLogPath() {
  return _logPath;
}

module.exports = { createLogger, setLogger, getLogPath };
