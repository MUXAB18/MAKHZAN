import { ClientErrorCode, type ApiErrorBody } from '@makhzan/shared';

/** Base class for everything the client throws. `code` is stable and safe to branch on. */
export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** The server answered with a non-success status. Carries the server's error envelope. */
export class ApiError extends ApiClientError {
  public readonly details?: unknown;

  constructor(
    public readonly status: number,
    public readonly body: ApiErrorBody,
  ) {
    super(body.message, body.code);
    this.details = body.details;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
  get isForbidden(): boolean {
    return this.status === 403;
  }
  get isNotFound(): boolean {
    return this.status === 404;
  }
  get isValidationError(): boolean {
    return this.code === 'VALIDATION_FAILED';
  }
  get isServerError(): boolean {
    return this.status >= 500;
  }
}

/** The request never produced an HTTP response (offline, DNS, refused connection, CORS). */
export class NetworkError extends ApiClientError {
  constructor(cause?: unknown) {
    super('Network request failed', ClientErrorCode.NETWORK_ERROR);
    this.cause = cause;
  }
}

export class TimeoutError extends ApiClientError {
  constructor(public readonly timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`, ClientErrorCode.TIMEOUT);
  }
}

/** The caller aborted via its own AbortSignal. */
export class AbortedError extends ApiClientError {
  constructor() {
    super('Request was aborted', ClientErrorCode.ABORTED);
  }
}

/** The server replied with something that is not the standard JSON envelope. */
export class InvalidResponseError extends ApiClientError {
  constructor(public readonly status: number) {
    super(`Unexpected response from server (HTTP ${status})`, ClientErrorCode.INVALID_RESPONSE);
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
