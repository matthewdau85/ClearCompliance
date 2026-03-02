// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AbrLookupService, AbrLookupError } from './abrLookupService.js';

// Sample ABR XML responses for testing
const COMPANY_XML = `<?xml version="1.0" encoding="utf-8"?>
<ABRPayloadSearchResults>
  <response>
    <businessEntity202001>
      <ABN>
        <identifierValue>51824753556</identifierValue>
        <identifierStatus>Active</identifierStatus>
        <effectiveFrom>2000-07-01</effectiveFrom>
      </ABN>
      <entityStatus>
        <entityStatusCode>Active</entityStatusCode>
        <effectiveFrom>2000-07-01</effectiveFrom>
      </entityStatus>
      <entityType>
        <entityDescription>Australian Public Company</entityDescription>
        <entityTypeCode>PUB</entityTypeCode>
      </entityType>
      <mainName>
        <organisationName>ACME PTY LTD</organisationName>
        <effectiveFrom>2000-07-01</effectiveFrom>
      </mainName>
      <goodsAndServicesTax>
        <effectiveFrom>2000-07-01</effectiveFrom>
        <effectiveTo>0001-01-01</effectiveTo>
      </goodsAndServicesTax>
      <mainBusinessPhysicalAddress>
        <stateCode>NSW</stateCode>
        <postcode>2000</postcode>
      </mainBusinessPhysicalAddress>
    </businessEntity202001>
  </response>
</ABRPayloadSearchResults>`;

const INDIVIDUAL_XML = `<?xml version="1.0" encoding="utf-8"?>
<ABRPayloadSearchResults>
  <response>
    <businessEntity202001>
      <ABN>
        <identifierValue>53004085616</identifierValue>
        <identifierStatus>Active</identifierStatus>
        <effectiveFrom>2005-03-15</effectiveFrom>
      </ABN>
      <entityType>
        <entityDescription>Individual/Sole Trader</entityDescription>
        <entityTypeCode>IND</entityTypeCode>
      </entityType>
      <legalName>
        <givenName>John</givenName>
        <familyName>Smith</familyName>
        <effectiveFrom>2005-03-15</effectiveFrom>
      </legalName>
      <mainBusinessPhysicalAddress>
        <stateCode>VIC</stateCode>
        <postcode>3000</postcode>
      </mainBusinessPhysicalAddress>
    </businessEntity202001>
  </response>
</ABRPayloadSearchResults>`;

const CANCELLED_XML = `<?xml version="1.0" encoding="utf-8"?>
<ABRPayloadSearchResults>
  <response>
    <businessEntity202001>
      <ABN>
        <identifierValue>51824753556</identifierValue>
        <identifierStatus>Cancelled</identifierStatus>
        <effectiveFrom>2000-07-01</effectiveFrom>
        <replacedFrom>2023-06-30</replacedFrom>
      </ABN>
      <entityType>
        <entityDescription>Australian Public Company</entityDescription>
      </entityType>
      <mainName>
        <organisationName>OLD CORP PTY LTD</organisationName>
      </mainName>
    </businessEntity202001>
  </response>
</ABRPayloadSearchResults>`;

const NOT_FOUND_XML = `<?xml version="1.0" encoding="utf-8"?>
<ABRPayloadSearchResults>
  <response>
    <exception>
      <exceptionDescription>No record found for the provided ABN</exceptionDescription>
      <exceptionCode>Search</exceptionCode>
    </exception>
  </response>
</ABRPayloadSearchResults>`;

const ERROR_XML = `<?xml version="1.0" encoding="utf-8"?>
<ABRPayloadSearchResults>
  <response>
    <exception>
      <exceptionDescription>Invalid GUID supplied</exceptionDescription>
      <exceptionCode>AuthenticationException</exceptionCode>
    </exception>
  </response>
</ABRPayloadSearchResults>`;

describe('AbrLookupService', () => {
  let service: AbrLookupService;
  const originalGuid = process.env.ABR_GUID;

  beforeEach(() => {
    process.env.ABR_GUID = 'test-guid-12345';
    service = new AbrLookupService();
  });

  afterEach(() => {
    if (originalGuid === undefined) {
      delete process.env.ABR_GUID;
    } else {
      process.env.ABR_GUID = originalGuid;
    }
    vi.restoreAllMocks();
  });

  describe('isAvailable', () => {
    it('should return true when ABR_GUID is set', () => {
      expect(service.isAvailable()).toBe(true);
    });

    it('should return false when ABR_GUID is empty', () => {
      delete process.env.ABR_GUID;
      const s = new AbrLookupService();
      expect(s.isAvailable()).toBe(false);
    });
  });

  describe('lookupABN', () => {
    it('should reject invalid ABN checksum before API call', async () => {
      await expect(service.lookupABN('12345678901')).rejects.toThrow(AbrLookupError);
      await expect(service.lookupABN('12345678901')).rejects.toThrow('checksum');
    });

    it('should reject non-numeric ABN', async () => {
      await expect(service.lookupABN('abcdefghijk')).rejects.toThrow('checksum');
    });

    it('should throw SERVICE_UNAVAILABLE when GUID not configured', async () => {
      delete process.env.ABR_GUID;
      const s = new AbrLookupService();
      try {
        await s.lookupABN('51 824 753 556');
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(AbrLookupError);
        expect((err as AbrLookupError).code).toBe('SERVICE_UNAVAILABLE');
      }
    });

    it('should parse company ABN lookup result', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(COMPANY_XML, { status: 200 }));

      const result = await service.lookupABN('51 824 753 556');

      expect(result.abn).toBe('51824753556');
      expect(result.abnFormatted).toBe('51 824 753 556');
      expect(result.abnStatus).toBe('Active');
      expect(result.entityType).toBe('Company');
      expect(result.entityName.organisationName).toBe('ACME PTY LTD');
      expect(result.entityName.fullName).toBe('ACME PTY LTD');
      expect(result.gstRegistered).toBe(true);
      expect(result.gstRegisteredFrom).toBe('2000-07-01');
      expect(result.state).toBe('NSW');
      expect(result.postcode).toBe('2000');
    });

    it('should parse individual/sole trader lookup result', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(INDIVIDUAL_XML, { status: 200 }),
      );

      const result = await service.lookupABN('53004085616');

      expect(result.abnStatus).toBe('Active');
      expect(result.entityType).toBe('Individual');
      expect(result.entityName.givenName).toBe('John');
      expect(result.entityName.familyName).toBe('Smith');
      expect(result.entityName.fullName).toBe('John Smith');
      expect(result.entityName.organisationName).toBeNull();
      expect(result.gstRegistered).toBe(false);
      expect(result.state).toBe('VIC');
    });

    it('should detect cancelled ABN', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(CANCELLED_XML, { status: 200 }));

      const result = await service.lookupABN('51824753556');

      expect(result.abnStatus).toBe('Cancelled');
      expect(result.entityName.fullName).toBe('OLD CORP PTY LTD');
    });

    it('should throw NOT_FOUND for unknown ABN', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(NOT_FOUND_XML, { status: 200 }));

      try {
        await service.lookupABN('51824753556');
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(AbrLookupError);
        expect((err as AbrLookupError).code).toBe('NOT_FOUND');
      }
    });

    it('should throw API_ERROR for ABR error response', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(ERROR_XML, { status: 200 }));

      try {
        await service.lookupABN('51824753556');
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(AbrLookupError);
        expect((err as AbrLookupError).code).toBe('API_ERROR');
        expect((err as AbrLookupError).message).toContain('Invalid GUID');
      }
    });

    it('should throw API_ERROR for HTTP errors', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response('Server Error', { status: 500 }),
      );

      try {
        await service.lookupABN('51824753556');
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(AbrLookupError);
        expect((err as AbrLookupError).code).toBe('API_ERROR');
        expect((err as AbrLookupError).message).toContain('HTTP 500');
      }
    });

    it('should throw API_ERROR for network failures', async () => {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));

      try {
        await service.lookupABN('51824753556');
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(AbrLookupError);
        expect((err as AbrLookupError).code).toBe('API_ERROR');
        expect((err as AbrLookupError).message).toContain('ECONNREFUSED');
      }
    });

    it('should handle ABN with spaces', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(COMPANY_XML, { status: 200 }));

      const result = await service.lookupABN('51 824 753 556');
      expect(result.abn).toBe('51824753556');
    });

    it('should call ABR API with correct URL', async () => {
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response(COMPANY_XML, { status: 200 }));

      await service.lookupABN('51824753556');

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const calledUrl = fetchSpy.mock.calls[0]![0] as string;
      expect(calledUrl).toContain('searchString=51824753556');
      expect(calledUrl).toContain('authenticationGuid=test-guid-12345');
    });
  });
});
