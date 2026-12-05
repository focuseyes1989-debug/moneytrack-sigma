export class TransactionError extends Error {
  constructor(
    public code: string,
    public status = 400,
    public fields?: Record<string, string[] | undefined>,
  ) {
    super(code);
  }
}
