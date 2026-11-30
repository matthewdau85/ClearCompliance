import { describe, expect, it } from 'vitest';
import { PrepareBASRequestSchema } from './bas.js';

describe('PrepareBASRequestSchema', () => {
  it('defaults automatic BAS payment to false', () => {
    expect(PrepareBASRequestSchema.parse({ periodId: 'clxxxxxxxxxxxxxxxxxxxxxxxx' }).autoPayOnLodge).toBe(false);
  });
});
