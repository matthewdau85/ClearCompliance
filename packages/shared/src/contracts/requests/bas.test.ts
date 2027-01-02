import { describe, expect, it } from 'vitest';
import { PrepareBASRequestSchema } from './bas.js';

describe('PrepareBASRequestSchema', () => {
  it('defaults automatic BAS payment to false', () => {
    expect(
      PrepareBASRequestSchema.parse({ periodId: 'c123456789012345678901234' }).autoPayOnLodge,
    ).toBe(false);
  });
});
