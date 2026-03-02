// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ABR (Australian Business Register) Lookup Service
 *
 * Integrates with the ABR Web Services API to look up and verify ABN details.
 * Free registration required — obtain a GUID from https://abr.business.gov.au/Tools/WebServices
 *
 * API Docs: https://abr.business.gov.au/Documentation/WebServiceResponse
 *
 * When ABR_GUID is not configured, the service returns a structured error
 * indicating that live lookup is unavailable.
 */

import { isValidABN, formatABN } from '@clearcompliance/shared';

const ABR_BASE_URL =
  process.env.ABR_BASE_URL ?? 'https://abr.business.gov.au/abrxmlsearch/AbrXmlSearch.asmx';

export type EntityType =
  | 'Individual'
  | 'Company'
  | 'Partnership'
  | 'Trust'
  | 'Super Fund'
  | 'Government'
  | 'Other';

export interface AbrEntityName {
  organisationName: string | null;
  givenName: string | null;
  familyName: string | null;
  fullName: string;
}

export interface AbrLookupResult {
  abn: string;
  abnFormatted: string;
  abnStatus: 'Active' | 'Cancelled';
  abnStatusEffectiveFrom: string | null;
  entityType: EntityType;
  entityName: AbrEntityName;
  gstRegistered: boolean;
  gstRegisteredFrom: string | null;
  state: string | null;
  postcode: string | null;
  lastUpdated: string;
}

export class AbrLookupError extends Error {
  constructor(
    message: string,
    public readonly code: 'INVALID_ABN' | 'NOT_FOUND' | 'SERVICE_UNAVAILABLE' | 'API_ERROR',
  ) {
    super(message);
    this.name = 'AbrLookupError';
  }
}

export class AbrLookupService {
  private get guid(): string {
    return process.env.ABR_GUID ?? '';
  }

  /**
   * Check if live ABR lookup is available (GUID configured)
   */
  isAvailable(): boolean {
    return this.guid.length > 0;
  }

  /**
   * Look up an ABN via the ABR API.
   * Validates checksum locally first, then queries ABR for live data.
   */
  async lookupABN(abn: string): Promise<AbrLookupResult> {
    const cleanAbn = abn.replace(/\s/g, '');

    // Local checksum validation first (avoid unnecessary API call)
    if (!isValidABN(cleanAbn)) {
      throw new AbrLookupError('ABN fails checksum validation', 'INVALID_ABN');
    }

    if (!this.isAvailable()) {
      throw new AbrLookupError(
        'ABR lookup is not configured. Set ABR_GUID environment variable.',
        'SERVICE_UNAVAILABLE',
      );
    }

    const url = `${ABR_BASE_URL}/SearchByABNv202001?searchString=${cleanAbn}&includeHistoricalDetails=N&authenticationGuid=${this.guid}`;

    let responseText: string;
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'ClearCompliance/1.0' },
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        throw new AbrLookupError(`ABR API returned HTTP ${response.status}`, 'API_ERROR');
      }
      responseText = await response.text();
    } catch (err) {
      if (err instanceof AbrLookupError) throw err;
      throw new AbrLookupError(`ABR API request failed: ${(err as Error).message}`, 'API_ERROR');
    }

    return this.parseAbrResponse(responseText, cleanAbn);
  }

  /**
   * Parse ABR XML response into a structured result.
   * The ABR returns XML; we parse the key fields without a full XML library.
   */
  private parseAbrResponse(xml: string, abn: string): AbrLookupResult {
    // Check for ABR-level errors
    const exceptionMatch = xml.match(
      /<exception>\s*<exceptionDescription>(.*?)<\/exceptionDescription>/s,
    );
    if (exceptionMatch) {
      const desc = exceptionMatch[1]?.trim() ?? 'Unknown error';
      if (
        desc.toLowerCase().includes('no record found') ||
        desc.toLowerCase().includes('search text is not a valid')
      ) {
        throw new AbrLookupError(`ABN not found in ABR: ${desc}`, 'NOT_FOUND');
      }
      throw new AbrLookupError(`ABR returned error: ${desc}`, 'API_ERROR');
    }

    // ABN status
    const abnStatusMatch = xml.match(
      /<ABN>.*?<identifierStatus>(.*?)<\/identifierStatus>.*?<\/ABN>/s,
    );
    const abnStatus = abnStatusMatch?.[1]?.trim() === 'Active' ? 'Active' : 'Cancelled';

    const abnEffectiveFrom =
      this.extractTag(xml, 'replacedFrom') || this.extractDateFromAbnTag(xml);

    // Entity type
    const entityType = this.parseEntityType(xml);

    // Entity name — try organisation name first, then individual
    const entityName = this.parseEntityName(xml);

    // GST registration
    const gstBlock = xml.match(/<goodsAndServicesTax>.*?<\/goodsAndServicesTax>/s);
    const gstRegistered = gstBlock
      ? /effectiveTo>0001-01-01/i.test(gstBlock[0]) || !/<effectiveTo>/i.test(gstBlock[0])
      : false;
    const gstFromMatch = gstBlock?.[0]?.match(/<effectiveFrom>([\d-]+)<\/effectiveFrom>/);
    const gstRegisteredFrom = gstFromMatch?.[1] ?? null;

    // Location
    const state = this.extractTag(xml, 'stateCode');
    const postcode = this.extractTag(xml, 'postcode');

    return {
      abn,
      abnFormatted: formatABN(abn),
      abnStatus,
      abnStatusEffectiveFrom: abnEffectiveFrom,
      entityType,
      entityName,
      gstRegistered,
      gstRegisteredFrom,
      state,
      postcode,
      lastUpdated: new Date().toISOString(),
    };
  }

  private parseEntityType(xml: string): EntityType {
    const typeMatch = xml.match(
      /<entityType>.*?<entityDescription>(.*?)<\/entityDescription>.*?<\/entityType>/s,
    );
    const desc = typeMatch?.[1]?.trim()?.toLowerCase() ?? '';
    if (desc.includes('company')) return 'Company';
    if (desc.includes('individual') || desc.includes('sole trader')) return 'Individual';
    if (desc.includes('partnership')) return 'Partnership';
    if (desc.includes('trust')) return 'Trust';
    if (desc.includes('super') || desc.includes('fund')) return 'Super Fund';
    if (desc.includes('government') || desc.includes('commonwealth') || desc.includes('state'))
      return 'Government';
    return 'Other';
  }

  private parseEntityName(xml: string): AbrEntityName {
    // Try organisation/trading name first
    const orgNameMatch = xml.match(
      /<mainName>.*?<organisationName>(.*?)<\/organisationName>.*?<\/mainName>/s,
    );
    if (orgNameMatch?.[1]) {
      return {
        organisationName: orgNameMatch[1].trim(),
        givenName: null,
        familyName: null,
        fullName: orgNameMatch[1].trim(),
      };
    }

    // Try trading name
    const tradingNameMatch = xml.match(
      /<mainTradingName>.*?<organisationName>(.*?)<\/organisationName>.*?<\/mainTradingName>/s,
    );
    if (tradingNameMatch?.[1]) {
      return {
        organisationName: tradingNameMatch[1].trim(),
        givenName: null,
        familyName: null,
        fullName: tradingNameMatch[1].trim(),
      };
    }

    // Try individual name (legalName)
    const givenMatch = xml.match(/<legalName>.*?<givenName>(.*?)<\/givenName>.*?<\/legalName>/s);
    const familyMatch = xml.match(/<legalName>.*?<familyName>(.*?)<\/familyName>.*?<\/legalName>/s);
    const given = givenMatch?.[1]?.trim() ?? null;
    const family = familyMatch?.[1]?.trim() ?? null;
    const fullName = [given, family].filter(Boolean).join(' ') || 'Unknown';

    return {
      organisationName: null,
      givenName: given,
      familyName: family,
      fullName,
    };
  }

  private extractTag(xml: string, tag: string): string | null {
    const match = xml.match(new RegExp(`<${tag}>(.*?)</${tag}>`, 's'));
    return match?.[1]?.trim() || null;
  }

  private extractDateFromAbnTag(xml: string): string | null {
    const match = xml.match(/<ABN>.*?<effectiveFrom>([\d-]+)<\/effectiveFrom>.*?<\/ABN>/s);
    return match?.[1] ?? null;
  }
}
