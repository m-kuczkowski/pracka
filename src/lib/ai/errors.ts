// A generation may already have been billed. Queue retries require human review.
export class AIExecutionError extends Error {
  constructor(
    message: string,
    public readonly usageState: 'UNKNOWN' | 'RECORDED',
  ) {
    super(message);
    this.name = 'AIExecutionError';
  }
}
