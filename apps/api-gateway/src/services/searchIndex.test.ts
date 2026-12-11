// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Search Index Tests — help scoring + Learn word matching
 */

import { describe, it, expect } from 'vitest';
import {
  HELP_SEARCH_INDEX,
  searchHelpIndex,
  tokenizeQuery,
  learnWordConditions,
} from './searchIndex.js';

describe('searchHelpIndex', () => {
  it('answers "when is my BAS due?" with the BAS deadlines article first', () => {
    const hits = searchHelpIndex('when is my BAS due?');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].entry.id).toBe('bas-deadlines');
  });

  it('answers "what is GIC?" with the BAS deadlines article', () => {
    const hits = searchHelpIndex('what is GIC?');
    expect(hits.some((h) => h.entry.id === 'bas-deadlines')).toBe(true);
  });

  it('finds regulator tokens and the ATO monitor by name', () => {
    expect(searchHelpIndex('regulator token')[0].entry.id).toBe('regulator-tokens');
    expect(searchHelpIndex('ato monitor')[0].entry.id).toBe('ato-monitor');
  });

  it('finds Payday Super help via the deadlines article', () => {
    const hits = searchHelpIndex('payday super');
    expect(hits.some((h) => h.entry.id === 'bas-deadlines')).toBe(true);
  });

  it('returns nothing for a stopwords-only query', () => {
    expect(searchHelpIndex('what is the')).toEqual([]);
    expect(searchHelpIndex('')).toEqual([]);
  });

  it('covers every HELP_CONTENT key (keep in sync with HelpPanel.tsx)', () => {
    const expected = [
      'dashboard',
      'periods',
      'period-detail',
      'ledger',
      'evidence',
      'integrations',
      'obligations',
      'alerts',
      'incidents',
      'bas',
      'bas-deadlines',
      'ai',
      'learn',
      'audit',
      'regulator',
      'settings',
      'tax',
      'accounts',
      'allocations',
      'reconciliation',
      'payto',
      'trust',
      'agents',
      'tokens',
      'regulator-tokens',
      'ato-monitor',
      'profile',
      'wizard',
      'auto-ingest',
    ];
    expect(HELP_SEARCH_INDEX.map((e) => e.id).sort()).toEqual([...expected].sort());
  });
});

describe('tokenizeQuery', () => {
  it('drops stopwords and keeps significant words', () => {
    expect(tokenizeQuery('when is my BAS due?')).toEqual(['bas', 'due']);
    expect(tokenizeQuery('what is GIC')).toEqual(['gic']);
  });
});

describe('learnWordConditions', () => {
  it('requires every word, matched against any field', () => {
    const where = learnWordConditions(['bas', 'due'], ['title', 'content']);
    expect(where).toEqual({
      AND: [
        {
          OR: [
            { title: { contains: 'bas', mode: 'insensitive' } },
            { content: { contains: 'bas', mode: 'insensitive' } },
          ],
        },
        {
          OR: [
            { title: { contains: 'due', mode: 'insensitive' } },
            { content: { contains: 'due', mode: 'insensitive' } },
          ],
        },
      ],
    });
  });

  it('returns null when there is nothing significant to match', () => {
    expect(learnWordConditions([], ['title'])).toBeNull();
    expect(learnWordConditions(['a'], ['title'])).toBeNull();
    expect(learnWordConditions(['bas'], [])).toBeNull();
  });
});
