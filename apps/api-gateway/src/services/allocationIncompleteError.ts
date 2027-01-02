/** Expected incomplete allocation input; never includes raw provider errors or account IDs. */
export class AllocationIncompleteError extends Error {
  constructor(
    public readonly taxType: string,
    public readonly reason:
      | 'CALCULATION_FAILED'
      | 'MISSING_DESIGNATED_ACCOUNT'
      | 'AMBIGUOUS_RESERVE_PROVENANCE',
  ) {
    super(
      reason === 'CALCULATION_FAILED'
        ? taxType + ' calculation incomplete'
        : reason === 'MISSING_DESIGNATED_ACCOUNT'
          ? taxType + ' designated account missing'
          : taxType + ' reserve provenance ambiguous',
    );
    this.name = 'AllocationIncompleteError';
  }
}
