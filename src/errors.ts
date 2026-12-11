export class FaturaError extends Error {
  constructor(
    message: string,
    public readonly request?: unknown,
    public readonly response?: unknown,
    public readonly status?: number,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ApiError extends FaturaError {}
export class BadResponseError extends FaturaError {}
export class SessionExpiredError extends ApiError {}
export class InvalidArgumentError extends FaturaError {}
export class InvalidFormatError extends FaturaError {}
export class DraftPreflightError extends FaturaError {}
export class DraftCorrelationError extends FaturaError {}
