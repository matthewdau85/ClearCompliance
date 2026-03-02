// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, beforeEach } from 'vitest';
import { PayeeService } from './payeeService.js';

describe('PayeeService', () => {
  let service: PayeeService;

  beforeEach(() => {
    service = new PayeeService('org-1');
  });

  describe('create', () => {
    it('should create an employee payee', () => {
      const payee = service.create({ name: 'Jane Smith', classification: 'EMPLOYEE' });
      expect(payee.name).toBe('Jane Smith');
      expect(payee.classification).toBe('EMPLOYEE');
      expect(payee.organisationId).toBe('org-1');
      expect(payee.id).toBeDefined();
    });

    it('should create a contractor payee', () => {
      const payee = service.create({ name: 'Bob Builder', classification: 'CONTRACTOR' });
      expect(payee.classification).toBe('CONTRACTOR');
    });

    it('should store optional TFN', () => {
      const payee = service.create({ name: 'Jane', classification: 'EMPLOYEE', tfn: '123456789' });
      expect(payee.tfn).toBe('123456789');
    });

    it('should reject empty name', () => {
      expect(() => service.create({ name: '', classification: 'EMPLOYEE' })).toThrow(
        'name is required',
      );
    });

    it('should reject invalid classification', () => {
      expect(() => service.create({ name: 'X', classification: 'INTERN' as any })).toThrow(
        'EMPLOYEE or CONTRACTOR',
      );
    });
  });

  describe('get', () => {
    it('should retrieve a payee by ID', () => {
      const created = service.create({ name: 'Jane', classification: 'EMPLOYEE' });
      const found = service.get(created.id);
      expect(found).toBeDefined();
      expect(found!.name).toBe('Jane');
    });

    it('should return undefined for unknown ID', () => {
      expect(service.get('nonexistent')).toBeUndefined();
    });
  });

  describe('list', () => {
    it('should list all payees', () => {
      service.create({ name: 'Jane', classification: 'EMPLOYEE' });
      service.create({ name: 'Bob', classification: 'CONTRACTOR' });
      expect(service.list()).toHaveLength(2);
    });

    it('should filter by classification', () => {
      service.create({ name: 'Jane', classification: 'EMPLOYEE' });
      service.create({ name: 'Bob', classification: 'CONTRACTOR' });
      expect(service.list('EMPLOYEE')).toHaveLength(1);
      expect(service.list('CONTRACTOR')).toHaveLength(1);
    });

    it('should return empty array when no payees', () => {
      expect(service.list()).toHaveLength(0);
    });
  });

  describe('reclassify', () => {
    it('should reclassify EMPLOYEE to CONTRACTOR', () => {
      const payee = service.create({ name: 'Jane', classification: 'EMPLOYEE' });

      const result = service.reclassify(payee.id, 'CONTRACTOR');

      expect(result.previousClassification).toBe('EMPLOYEE');
      expect(result.newClassification).toBe('CONTRACTOR');
      expect(result.reclassifiedAt).toBeInstanceOf(Date);

      const updated = service.get(payee.id)!;
      expect(updated.classification).toBe('CONTRACTOR');
      expect(updated.reclassifiedFrom).toBe('EMPLOYEE');
    });

    it('should reclassify CONTRACTOR to EMPLOYEE', () => {
      const payee = service.create({ name: 'Bob', classification: 'CONTRACTOR' });
      const result = service.reclassify(payee.id, 'EMPLOYEE');
      expect(result.newClassification).toBe('EMPLOYEE');
    });

    it('should throw when payee not found', () => {
      expect(() => service.reclassify('nonexistent', 'EMPLOYEE')).toThrow('not found');
    });

    it('should throw when already classified as target', () => {
      const payee = service.create({ name: 'Jane', classification: 'EMPLOYEE' });
      expect(() => service.reclassify(payee.id, 'EMPLOYEE')).toThrow('already classified');
    });
  });

  describe('delete', () => {
    it('should delete a payee', () => {
      const payee = service.create({ name: 'Jane', classification: 'EMPLOYEE' });
      expect(service.delete(payee.id)).toBe(true);
      expect(service.get(payee.id)).toBeUndefined();
    });

    it('should return false for unknown ID', () => {
      expect(service.delete('nonexistent')).toBe(false);
    });
  });
});
