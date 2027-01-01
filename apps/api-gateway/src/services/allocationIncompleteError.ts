/** Expected incomplete allocation input; never includes raw provider errors or account IDs. */
export class AllocationIncompleteError extends Error {
  constructor(
    public readonly taxType: string,
    public readonly reason: 'CALCULATION_FAILED' | 'MISSING_DESIGNATED_ACCOUNT',
  ) {
    super(
      reason === 'CALCULATION_FAILED'
        ? taxType + ' calculation incomplete'
        : taxType + ' designated account missing',
    );
    this.name = 'AllocationIncompleteError';
  }
}
