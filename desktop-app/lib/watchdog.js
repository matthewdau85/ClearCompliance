// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearCompliance Desktop — Watchdog Monitor
 *
 * Periodic health monitor for child processes. Detects silent child death
 * and unresponsive ports (zombie processes). Emits events so main.js can
 * show user-facing dialogs or trigger clean shutdown.
 *
 * Features:
 *   - Interval-based PID liveness checks
 *   - Port connectivity checks (catches zombie processes)
 *   - EventEmitter interface for child-died, port-lost, health-ok
 *   - Configurable check interval and port list
 *   - Safe to start/stop multiple times
 *
 * Failure modes prevented:
 *   - Silent child death: user sees stale UI while backend is gone
 *   - Zombie process: PID alive but port not responding
 *   - Undetected postgres crash: triggers clean shutdown instead of hang
 */

'use strict';

const { EventEmitter } = require('events');
const net = require('net');
const registry = require('./process-registry');

class Watchdog extends EventEmitter {
  constructor() {
    super();
    this._timer = null;
    this._running = false;
    this._ports = [];
    this._intervalMs = 10000;
    this._log = () => {};
    this._isShuttingDown = false;
  }

  /**
   * Set the logger function.
   * @param {(msg: string) => void} fn
   */
  setLog(fn) {
    this._log = fn;
  }

  /**
   * Start periodic health monitoring.
   *
   * @param {Object} [options]
   * @param {number}   [options.intervalMs=10000] - Check interval
   * @param {number[]} [options.ports=[5499, 3210]] - Ports to monitor
   */
  start(options = {}) {
    if (this._running) return;

    this._intervalMs = options.intervalMs || 10000;
    this._ports = options.ports || [5499, 3210];
    this._running = true;
    this._isShuttingDown = false;

    this._log(`Watchdog started (interval=${this._intervalMs}ms, ports=[${this._ports.join(',')}])`);

    this._timer = setInterval(() => this._check(), this._intervalMs);
    // Don't block process exit
    if (this._timer.unref) this._timer.unref();
  }

  /**
   * Stop the watchdog. Safe to call multiple times.
   */
  stop() {
    if (!this._running) return;
    this._running = false;
    this._isShuttingDown = true;

    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }

    this._log('Watchdog stopped');
  }

  /**
   * Synchronous check: are all registered children alive?
   * Does NOT check ports (async). Use for quick pre-flight checks.
   * @returns {boolean}
   */
  isHealthy() {
    const entries = registry.entries();
    for (const entry of entries) {
      if (entry.pid && !registry.isAlive(entry.pid)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Internal: run a single health check cycle.
   * @private
   */
  async _check() {
    if (this._isShuttingDown) return;

    const entries = registry.entries();

    // Check PID liveness
    for (const entry of entries) {
      if (!entry.pid) continue;

      if (!registry.isAlive(entry.pid)) {
        this._log(`Watchdog: child ${entry.name} (PID=${entry.pid}) is DEAD`);
        this.emit('child-died', entry.name, entry.pid);
        registry.unregister(entry.name);
      }
    }

    // Check port liveness
    for (const port of this._ports) {
      const alive = await this._probePort(port);
      if (!alive && !this._isShuttingDown) {
        this._log(`Watchdog: port ${port} is NOT responding`);
        this.emit('port-lost', port);
      }
    }

    // If everything is healthy, emit ok
    if (!this._isShuttingDown) {
      const allChildrenAlive = registry.entries().every(
        (e) => !e.pid || registry.isAlive(e.pid),
      );
      if (allChildrenAlive) {
        this.emit('health-ok');
      }
    }
  }

  /**
   * Probe a port with a short timeout.
   * @param {number} port
   * @returns {Promise<boolean>}
   * @private
   */
  _probePort(port) {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      let settled = false;

      function done(result) {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve(result);
      }

      socket.setTimeout(2000);
      socket.on('connect', () => done(true));
      socket.on('timeout', () => done(false));
      socket.on('error', () => done(false));
      socket.connect(port, '127.0.0.1');
    });
  }
}

// Singleton instance
const watchdog = new Watchdog();

module.exports = watchdog;
