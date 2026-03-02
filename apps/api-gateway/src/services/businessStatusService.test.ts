// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BusinessStatusService, BusinessStatusError } from './businessStatusService.js';

const mockPrisma = {
  organisation: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
} as any;

describe('BusinessStatusService', () => {
  let service: BusinessStatusService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new BusinessStatusService(mockPrisma);
  });

  describe('getStatus', () => {
    it('should return ACTIVE when businessStatus is null', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue({ businessStatus: null });
      const status = await service.getStatus('org-1');
      expect(status).toBe('ACTIVE');
    });

    it('should return the stored business status', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue({ businessStatus: 'CEASED' });
      const status = await service.getStatus('org-1');
      expect(status).toBe('CEASED');
    });

    it('should throw when organisation not found', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue(null);
      await expect(service.getStatus('org-x')).rejects.toThrow('Organisation not found');
    });
  });

  describe('updateStatus', () => {
    it('should allow ACTIVE → CEASED transition', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue({ businessStatus: 'ACTIVE' });
      mockPrisma.organisation.update.mockResolvedValue({});

      const result = await service.updateStatus('org-1', 'CEASED');

      expect(result.previousStatus).toBe('ACTIVE');
      expect(result.currentStatus).toBe('CEASED');
      expect(mockPrisma.organisation.update).toHaveBeenCalled();
    });

    it('should allow ACTIVE → ADMINISTRATION transition', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue({ businessStatus: 'ACTIVE' });
      mockPrisma.organisation.update.mockResolvedValue({});

      const result = await service.updateStatus('org-1', 'ADMINISTRATION');
      expect(result.currentStatus).toBe('ADMINISTRATION');
    });

    it('should allow ADMINISTRATION → ACTIVE transition', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue({ businessStatus: 'ADMINISTRATION' });
      mockPrisma.organisation.update.mockResolvedValue({});

      const result = await service.updateStatus('org-1', 'ACTIVE');
      expect(result.currentStatus).toBe('ACTIVE');
    });

    it('should block CEASED → ACTIVE transition (terminal state)', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue({ businessStatus: 'CEASED' });

      await expect(service.updateStatus('org-1', 'ACTIVE')).rejects.toThrow(
        'Invalid status transition',
      );
    });

    it('should no-op when status is already the target', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue({ businessStatus: 'ACTIVE' });

      const result = await service.updateStatus('org-1', 'ACTIVE');
      expect(result.previousStatus).toBe('ACTIVE');
      expect(result.currentStatus).toBe('ACTIVE');
      expect(mockPrisma.organisation.update).not.toHaveBeenCalled();
    });

    it('should reject invalid status values', async () => {
      await expect(service.updateStatus('org-1', 'INVALID' as any)).rejects.toThrow(
        'Invalid business status',
      );
    });
  });

  describe('assertCanCreatePeriod', () => {
    it('should allow period creation for ACTIVE org', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue({ businessStatus: 'ACTIVE' });
      await expect(service.assertCanCreatePeriod('org-1')).resolves.not.toThrow();
    });

    it('should allow period creation for ADMINISTRATION org', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue({ businessStatus: 'ADMINISTRATION' });
      await expect(service.assertCanCreatePeriod('org-1')).resolves.not.toThrow();
    });

    it('should block period creation for CEASED org', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue({ businessStatus: 'CEASED' });
      await expect(service.assertCanCreatePeriod('org-1')).rejects.toThrow('ceased trading');
    });
  });

  describe('isInAdministration', () => {
    it('should return true for ADMINISTRATION status', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue({ businessStatus: 'ADMINISTRATION' });
      expect(await service.isInAdministration('org-1')).toBe(true);
    });

    it('should return false for ACTIVE status', async () => {
      mockPrisma.organisation.findFirst.mockResolvedValue({ businessStatus: 'ACTIVE' });
      expect(await service.isInAdministration('org-1')).toBe(false);
    });
  });
});
