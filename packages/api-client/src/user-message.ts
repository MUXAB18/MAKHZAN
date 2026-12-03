import { ApiErrorCode, ClientErrorCode } from '@makhzan/shared';
import { ApiClientError, ApiError } from './errors';

/** What the UI should do with an error, besides showing the message. */
export type UserErrorKind =
  | 'credentials'
  | 'unverified'
  | 'suspended'
  | 'forbidden-client'
  | 'session-expired'
  | 'validation'
  | 'conflict'
  | 'rate-limited'
  | 'offline'
  | 'unknown';

export interface UserFacingError {
  kind: UserErrorKind;
  message: string;
  /** Field-level messages when the server rejected specific inputs (`VALIDATION_FAILED`). */
  fieldErrors?: Record<string, string>;
}

const MESSAGES: Record<string, { kind: UserErrorKind; message: string }> = {
  [ApiErrorCode.INVALID_CREDENTIALS]: {
    kind: 'credentials',
    message: 'Incorrect email or password.',
  },
  [ApiErrorCode.EMAIL_NOT_VERIFIED]: {
    kind: 'unverified',
    message: 'Please verify your email address before signing in.',
  },
  [ApiErrorCode.ACCOUNT_SUSPENDED]: {
    kind: 'suspended',
    message: 'This account has been suspended. Contact Makhzan support for help.',
  },
  [ApiErrorCode.ACCOUNT_DISABLED]: {
    kind: 'suspended',
    message: 'This account has been disabled. Contact Makhzan support for help.',
  },
  [ApiErrorCode.CLIENT_NOT_ALLOWED]: {
    kind: 'forbidden-client',
    message: 'This account cannot sign in here.',
  },
  [ApiErrorCode.ACCESS_TOKEN_INVALID]: {
    kind: 'session-expired',
    message: 'Your session has expired. Please sign in again.',
  },
  [ApiErrorCode.REFRESH_TOKEN_INVALID]: {
    kind: 'session-expired',
    message: 'Your session has expired. Please sign in again.',
  },
  [ApiErrorCode.UNAUTHORIZED]: {
    kind: 'session-expired',
    message: 'Your session has expired. Please sign in again.',
  },
  [ApiErrorCode.EMAIL_ALREADY_REGISTERED]: {
    kind: 'conflict',
    message: 'An account with this email already exists. Try signing in instead.',
  },
  [ApiErrorCode.VERIFICATION_TOKEN_INVALID]: {
    kind: 'validation',
    message: 'This verification link is invalid or has expired.',
  },
  [ApiErrorCode.RESET_TOKEN_INVALID]: {
    kind: 'validation',
    message: 'This password reset link is invalid or has expired. Request a new one.',
  },
  [ApiErrorCode.TOO_MANY_REQUESTS]: {
    kind: 'rate-limited',
    message: 'Too many attempts. Please wait a minute and try again.',
  },
  [ApiErrorCode.ALREADY_EXISTS]: { kind: 'conflict', message: 'This already exists.' },
};

/**
 * Turns anything thrown by the API client into a safe, friendly message. Server error text for
 * 5xx responses, unknown codes and non-API errors is NEVER shown (it may reveal internals); the
 * app gets a generic message instead.
 */
export function toUserError(error: unknown): UserFacingError {
  if (error instanceof ApiError) {
    const known = MESSAGES[error.code];
    if (known) return known;
    if (error.isValidationError) {
      return {
        kind: 'validation',
        message: 'Please check the highlighted fields.',
        fieldErrors: fieldErrorsOf(error),
      };
    }
    if (error.isServerError) {
      return {
        kind: 'unknown',
        message: 'Something went wrong on our side. Please try again shortly.',
      };
    }
    // 4xx with a code we have no wording for: the server's message is written for users
    // (e.g. "A business must keep at least one active owner"), 5xx never reaches here.
    return { kind: error.status === 409 ? 'conflict' : 'unknown', message: error.message };
  }
  if (error instanceof ApiClientError) {
    if (error.code === ClientErrorCode.NETWORK_ERROR || error.code === ClientErrorCode.TIMEOUT) {
      return {
        kind: 'offline',
        message: 'Cannot reach Makhzan. Check your connection and try again.',
      };
    }
    if (error.code === ClientErrorCode.ABORTED) return { kind: 'unknown', message: '' };
  }
  return { kind: 'unknown', message: 'Something went wrong. Please try again.' };
}

function fieldErrorsOf(error: ApiError): Record<string, string> | undefined {
  if (!Array.isArray(error.details)) return undefined;
  const out: Record<string, string> = {};
  for (const item of error.details as { path?: unknown; message?: unknown }[]) {
    if (typeof item?.path === 'string' && typeof item.message === 'string')
      out[item.path] ??= item.message;
  }
  return Object.keys(out).length ? out : undefined;
}
