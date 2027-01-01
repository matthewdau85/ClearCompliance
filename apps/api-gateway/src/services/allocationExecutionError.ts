export class AllocationExecutionError extends Error {
  constructor(
    public readonly reason:
      | 'PERIOD_NOT_FOUND'
      | 'PERIOD_NOT_OPEN'
      | 'INVALID_REQUEST'
      | 'STALE_RECOMMENDATION',
    message: string,
  ) {
    super(message);
    this.name = 'AllocationExecutionError';
  }
}
