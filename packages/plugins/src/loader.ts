// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Plugin Loader
 *
 * Loads and validates plugins from the registry.
 * MVP: In-memory plugins only.
 * Future: File-based or remote plugin loading.
 *
 * NOTE — same filename, different module: this file is the tax-plugin
 * registry (`PluginLoader`). It is not the same as
 * `packages/shared/src/config/loader.ts`, which loads and validates
 * environment configuration (`loadConfig`). Do not merge them.
 *
 * The plugin loader ensures:
 * 1. All plugins pass manifest validation
 * 2. All plugin data passes integrity verification (checksums)
 * 3. Only one plugin is effective for a given jurisdiction/date
 *
 * @module @clearcompliance/plugins
 */

import { sha256, canonicalJson } from '@clearcompliance/shared';
import type { Plugin, PluginManifest } from './types.js';
import { buildAuYearPlugins } from './engine.js';

/**
 * Error thrown when plugin loading or validation fails
 */
export class PluginLoadError extends Error {
  constructor(
    message: string,
    public readonly pluginId: string,
  ) {
    super(`Plugin "${pluginId}": ${message}`);
    this.name = 'PluginLoadError';
  }
}

/**
 * Plugin loader and registry
 *
 * Manages registration, validation, and retrieval of plugins.
 */
export class PluginLoader {
  private plugins: Map<string, Plugin> = new Map();

  /**
   * Register a plugin
   *
   * Validates the manifest and verifies checksums before registration.
   * Throws PluginLoadError if validation fails.
   */
  register(plugin: Plugin): void {
    // Validate manifest
    this.validateManifest(plugin.manifest);

    // Verify checksums
    this.verifyChecksums(plugin);

    // Check for duplicate ID
    if (this.plugins.has(plugin.manifest.id)) {
      throw new PluginLoadError('Plugin already registered', plugin.manifest.id);
    }

    this.plugins.set(plugin.manifest.id, plugin);
  }

  /**
   * Unregister a plugin by ID
   */
  unregister(pluginId: string): boolean {
    return this.plugins.delete(pluginId);
  }

  /**
   * Get plugin by ID
   */
  get(pluginId: string): Plugin | undefined {
    return this.plugins.get(pluginId);
  }

  /**
   * Get plugin effective for a given jurisdiction and date
   *
   * Returns the first plugin matching:
   * - Same jurisdiction
   * - effectiveFrom <= date <= effectiveTo (or effectiveTo is null)
   */
  getEffective(jurisdiction: string, date: Date): Plugin | undefined {
    // toISOString() always returns format "YYYY-MM-DDTHH:mm:ss.sssZ"
    // so split('T')[0] always exists
    const dateStr = date.toISOString().split('T')[0] as string;

    for (const plugin of this.plugins.values()) {
      if (plugin.manifest.jurisdiction !== jurisdiction) {
        continue;
      }

      const from = plugin.manifest.effectiveFrom;
      const to = plugin.manifest.effectiveTo;

      if (dateStr >= from && (to === null || dateStr <= to)) {
        return plugin;
      }
    }

    return undefined;
  }

  /**
   * List all registered plugin manifests
   */
  list(): PluginManifest[] {
    return Array.from(this.plugins.values()).map((p) => p.manifest);
  }

  /**
   * Check if a plugin is registered
   */
  has(pluginId: string): boolean {
    return this.plugins.has(pluginId);
  }

  /**
   * Clear all registered plugins
   */
  clear(): void {
    this.plugins.clear();
  }

  /**
   * Get expiry warnings for plugins expiring within daysAhead of the reference date.
   * Returns list of { pluginId, expiresOn, daysRemaining } for expiring plugins.
   */
  getExpiryWarnings(
    daysAhead: number = 30,
    referenceDate: Date = new Date(),
  ): Array<{ pluginId: string; expiresOn: string; daysRemaining: number }> {
    const warnings: Array<{ pluginId: string; expiresOn: string; daysRemaining: number }> = [];
    const refMs = referenceDate.getTime();

    for (const plugin of this.plugins.values()) {
      const to = plugin.manifest.effectiveTo;
      if (to === null) continue;

      const expiryMs = new Date(to + 'T23:59:59Z').getTime();
      const diffMs = expiryMs - refMs;
      const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      if (daysRemaining <= daysAhead) {
        warnings.push({
          pluginId: plugin.manifest.id,
          expiresOn: to,
          daysRemaining: Math.max(0, daysRemaining),
        });
      }
    }

    return warnings;
  }

  /**
   * Validate plugin manifest
   */
  private validateManifest(manifest: PluginManifest): void {
    if (!manifest.id || typeof manifest.id !== 'string') {
      throw new PluginLoadError('Missing or invalid id', manifest.id ?? 'unknown');
    }

    if (!manifest.name || typeof manifest.name !== 'string') {
      throw new PluginLoadError('Missing or invalid name', manifest.id);
    }

    if (!manifest.version || typeof manifest.version !== 'string') {
      throw new PluginLoadError('Missing or invalid version', manifest.id);
    }

    // Validate semantic version format (MAJOR.MINOR.PATCH with optional prerelease)
    const semverRegex = /^\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?$/;
    if (!semverRegex.test(manifest.version)) {
      throw new PluginLoadError(
        `Invalid semver version format: ${manifest.version} (expected MAJOR.MINOR.PATCH)`,
        manifest.id,
      );
    }

    if (!manifest.jurisdiction || typeof manifest.jurisdiction !== 'string') {
      throw new PluginLoadError('Missing or invalid jurisdiction', manifest.id);
    }

    if (!manifest.effectiveFrom || typeof manifest.effectiveFrom !== 'string') {
      throw new PluginLoadError('Missing or invalid effectiveFrom', manifest.id);
    }

    // Validate date format (YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(manifest.effectiveFrom)) {
      throw new PluginLoadError(
        `Invalid effectiveFrom date format: ${manifest.effectiveFrom}`,
        manifest.id,
      );
    }

    if (manifest.effectiveTo !== null) {
      if (typeof manifest.effectiveTo !== 'string' || !dateRegex.test(manifest.effectiveTo)) {
        throw new PluginLoadError(
          `Invalid effectiveTo date format: ${manifest.effectiveTo}`,
          manifest.id,
        );
      }

      // Ensure effectiveTo is after effectiveFrom
      if (manifest.effectiveTo < manifest.effectiveFrom) {
        throw new PluginLoadError('effectiveTo must be after effectiveFrom', manifest.id);
      }
    }

    if (!Array.isArray(manifest.taxTypes) || manifest.taxTypes.length === 0) {
      throw new PluginLoadError('Missing or empty taxTypes', manifest.id);
    }

    if (!manifest.checksums || typeof manifest.checksums !== 'object') {
      throw new PluginLoadError('Missing checksums', manifest.id);
    }
  }

  /**
   * Verify plugin data checksums for integrity
   */
  private verifyChecksums(plugin: Plugin): void {
    // Verify PAYGW coefficient tables checksum
    const paygwHash = sha256(canonicalJson(plugin.coefficientTables));
    if (plugin.manifest.checksums.paygwTables !== paygwHash) {
      throw new PluginLoadError(
        `PAYGW tables checksum mismatch. Expected: ${plugin.manifest.checksums.paygwTables}, Got: ${paygwHash}`,
        plugin.manifest.id,
      );
    }

    // Verify GST config checksum
    const gstHash = sha256(canonicalJson(plugin.gstConfig));
    if (plugin.manifest.checksums.gstConfig !== gstHash) {
      throw new PluginLoadError(
        `GST config checksum mismatch. Expected: ${plugin.manifest.checksums.gstConfig}, Got: ${gstHash}`,
        plugin.manifest.id,
      );
    }

    // Verify Super config checksum
    const superHash = sha256(canonicalJson(plugin.superConfig));
    if (plugin.manifest.checksums.superConfig !== superHash) {
      throw new PluginLoadError(
        `Super config checksum mismatch. Expected: ${plugin.manifest.checksums.superConfig}, Got: ${superHash}`,
        plugin.manifest.id,
      );
    }

    // Verify FBT config checksum (optional — not all plugins have FBT)
    if (plugin.fbtConfig && plugin.manifest.checksums.fbtConfig) {
      const fbtHash = sha256(canonicalJson(plugin.fbtConfig));
      if (plugin.manifest.checksums.fbtConfig !== fbtHash) {
        throw new PluginLoadError(
          `FBT config checksum mismatch. Expected: ${plugin.manifest.checksums.fbtConfig}, Got: ${fbtHash}`,
          plugin.manifest.id,
        );
      }
    }

    // Verify STSL coefficient tables checksum (optional — 2025-26+ plugins)
    if (plugin.stslCoefficientTables && plugin.manifest.checksums.stslTables) {
      const stslHash = sha256(canonicalJson(plugin.stslCoefficientTables));
      if (plugin.manifest.checksums.stslTables !== stslHash) {
        throw new PluginLoadError(
          `STSL tables checksum mismatch. Expected: ${plugin.manifest.checksums.stslTables}, Got: ${stslHash}`,
          plugin.manifest.id,
        );
      }
    }

    // Verify Medicare Levy config checksum (optional)
    if (plugin.medicareLevyConfig && plugin.manifest.checksums.medicareLevyConfig) {
      const mlHash = sha256(canonicalJson(plugin.medicareLevyConfig));
      if (plugin.manifest.checksums.medicareLevyConfig !== mlHash) {
        throw new PluginLoadError(
          `Medicare Levy config checksum mismatch. Expected: ${plugin.manifest.checksums.medicareLevyConfig}, Got: ${mlHash}`,
          plugin.manifest.id,
        );
      }
    }

    // Verify PAYGI config checksum (optional)
    if (plugin.paygiConfig && plugin.manifest.checksums.paygiConfig) {
      const paygiHash = sha256(canonicalJson(plugin.paygiConfig));
      if (plugin.manifest.checksums.paygiConfig !== paygiHash) {
        throw new PluginLoadError(
          `PAYGI config checksum mismatch. Expected: ${plugin.manifest.checksums.paygiConfig}, Got: ${paygiHash}`,
          plugin.manifest.id,
        );
      }
    }
  }
}

/**
 * Global plugin loader instance
 *
 * Use this singleton for most applications. For testing or isolated
 * environments, create new PluginLoader instances.
 */
export const pluginLoader = new PluginLoader();

/**
 * Register every AU tax-year plugin from the data registry into a loader.
 *
 * This is the one loader entry point for the year plugins: one call replaces
 * the old five guarded `register(auYYYYPlugin)` blocks. Plugins already
 * registered are skipped (no duplicate-ID error). Returns the plugins that
 * were built, in year order.
 *
 * Adding a year to `data/index.ts` makes it appear here with no other
 * change.
 */
export function registerAuYearPlugins(loader: PluginLoader = pluginLoader): Plugin[] {
  const plugins = buildAuYearPlugins();
  for (const plugin of plugins) {
    if (!loader.has(plugin.manifest.id)) {
      loader.register(plugin);
    }
  }
  return plugins;
}
