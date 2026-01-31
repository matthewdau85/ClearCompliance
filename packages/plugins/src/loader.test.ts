/**
 * Plugin Loader Tests
 *
 * Tests for plugin registration, validation, and retrieval.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { PluginLoader, PluginLoadError } from './loader.js';
import { au2024Plugin } from './au-2024/index.js';
import type { Plugin, PluginManifest } from './types.js';
import { sha256, canonicalJson } from '@clearcompliance/shared';

describe('PluginLoader', () => {
  let loader: PluginLoader;

  beforeEach(() => {
    loader = new PluginLoader();
  });

  describe('register', () => {
    it('should register a valid plugin', () => {
      loader.register(au2024Plugin);
      expect(loader.has('au-2024')).toBe(true);
    });

    it('should throw PluginLoadError for duplicate registration', () => {
      loader.register(au2024Plugin);
      expect(() => loader.register(au2024Plugin)).toThrow(PluginLoadError);
      expect(() => loader.register(au2024Plugin)).toThrow('already registered');
    });

    it('should throw PluginLoadError for missing id', () => {
      const invalidPlugin = {
        ...au2024Plugin,
        manifest: { ...au2024Plugin.manifest, id: '' },
      };
      expect(() => loader.register(invalidPlugin)).toThrow(PluginLoadError);
      expect(() => loader.register(invalidPlugin)).toThrow('Missing or invalid id');
    });

    it('should throw PluginLoadError for missing jurisdiction', () => {
      const invalidPlugin = {
        ...au2024Plugin,
        manifest: { ...au2024Plugin.manifest, jurisdiction: '' },
      };
      expect(() => loader.register(invalidPlugin)).toThrow(PluginLoadError);
      expect(() => loader.register(invalidPlugin)).toThrow('Missing or invalid jurisdiction');
    });

    it('should throw PluginLoadError for invalid date format', () => {
      const invalidPlugin = {
        ...au2024Plugin,
        manifest: { ...au2024Plugin.manifest, effectiveFrom: '2024/07/01' },
      };
      expect(() => loader.register(invalidPlugin)).toThrow(PluginLoadError);
      expect(() => loader.register(invalidPlugin)).toThrow('Invalid effectiveFrom date format');
    });

    it('should throw PluginLoadError when effectiveTo is before effectiveFrom', () => {
      const invalidPlugin = {
        ...au2024Plugin,
        manifest: {
          ...au2024Plugin.manifest,
          effectiveFrom: '2025-01-01',
          effectiveTo: '2024-01-01',
        },
      };
      expect(() => loader.register(invalidPlugin)).toThrow(PluginLoadError);
      expect(() => loader.register(invalidPlugin)).toThrow('effectiveTo must be after effectiveFrom');
    });

    it('should throw PluginLoadError for checksum mismatch', () => {
      const invalidPlugin = {
        ...au2024Plugin,
        manifest: {
          ...au2024Plugin.manifest,
          id: 'invalid-checksum',
          checksums: {
            ...au2024Plugin.manifest.checksums,
            paygwTables: 'invalid_checksum',
          },
        },
      };
      expect(() => loader.register(invalidPlugin)).toThrow(PluginLoadError);
      expect(() => loader.register(invalidPlugin)).toThrow('PAYGW tables checksum mismatch');
    });
  });

  describe('get', () => {
    it('should return registered plugin by ID', () => {
      loader.register(au2024Plugin);
      const plugin = loader.get('au-2024');
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2024');
    });

    it('should return undefined for unregistered plugin', () => {
      const plugin = loader.get('nonexistent');
      expect(plugin).toBeUndefined();
    });
  });

  describe('getEffective', () => {
    beforeEach(() => {
      loader.register(au2024Plugin);
    });

    it('should return plugin effective for date within range', () => {
      const date = new Date('2024-08-15');
      const plugin = loader.getEffective('AU', date);
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2024');
    });

    it('should return plugin effective on effectiveFrom date', () => {
      const date = new Date('2024-07-01');
      const plugin = loader.getEffective('AU', date);
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2024');
    });

    it('should return plugin effective on effectiveTo date', () => {
      const date = new Date('2025-06-30');
      const plugin = loader.getEffective('AU', date);
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2024');
    });

    it('should return undefined for date before effectiveFrom', () => {
      const date = new Date('2024-06-30');
      const plugin = loader.getEffective('AU', date);
      expect(plugin).toBeUndefined();
    });

    it('should return undefined for date after effectiveTo', () => {
      const date = new Date('2025-07-01');
      const plugin = loader.getEffective('AU', date);
      expect(plugin).toBeUndefined();
    });

    it('should return undefined for wrong jurisdiction', () => {
      const date = new Date('2024-08-15');
      const plugin = loader.getEffective('NZ', date);
      expect(plugin).toBeUndefined();
    });
  });

  describe('list', () => {
    it('should return empty array when no plugins registered', () => {
      const manifests = loader.list();
      expect(manifests).toEqual([]);
    });

    it('should return manifests of all registered plugins', () => {
      loader.register(au2024Plugin);
      const manifests = loader.list();
      expect(manifests).toHaveLength(1);
      expect(manifests[0].id).toBe('au-2024');
    });
  });

  describe('unregister', () => {
    it('should unregister a plugin', () => {
      loader.register(au2024Plugin);
      expect(loader.has('au-2024')).toBe(true);
      const result = loader.unregister('au-2024');
      expect(result).toBe(true);
      expect(loader.has('au-2024')).toBe(false);
    });

    it('should return false for nonexistent plugin', () => {
      const result = loader.unregister('nonexistent');
      expect(result).toBe(false);
    });
  });

  describe('clear', () => {
    it('should clear all plugins', () => {
      loader.register(au2024Plugin);
      expect(loader.list()).toHaveLength(1);
      loader.clear();
      expect(loader.list()).toHaveLength(0);
    });
  });

  describe('checksum verification', () => {
    it('should verify PAYGW tables checksum', () => {
      // Verify the checksum matches the canonical JSON hash
      const expectedHash = sha256(canonicalJson(au2024Plugin.paygwTables));
      expect(au2024Plugin.manifest.checksums.paygwTables).toBe(expectedHash);
    });

    it('should verify GST config checksum', () => {
      const expectedHash = sha256(canonicalJson(au2024Plugin.gstConfig));
      expect(au2024Plugin.manifest.checksums.gstConfig).toBe(expectedHash);
    });

    it('should verify Super config checksum', () => {
      const expectedHash = sha256(canonicalJson(au2024Plugin.superConfig));
      expect(au2024Plugin.manifest.checksums.superConfig).toBe(expectedHash);
    });
  });
});
