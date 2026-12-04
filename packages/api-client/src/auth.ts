import type {
  AuthSession,
  ClientType,
  AuthTokens,
  AuthUser,
  MessageResult,
  RegisterResult,
} from '@makhzan/shared';
import type { ApiClient } from './client';
import type { RequestOptions } from './types';

/** Credentials/payloads are plain objects; validate them with the schemas in @makhzan/validators. */
export class AuthApi {
  constructor(private readonly client: ApiClient) {}

  register(
    input: { email: string; password: string; fullName: string; phone?: string },
    options?: RequestOptions,
  ) {
    return this.client.post<RegisterResult>('/auth/register', input, options);
  }

  login(
    input: { email: string; password: string; clientType: ClientType },
    options?: RequestOptions,
  ) {
    return this.client.post<AuthSession>('/auth/login', input, options);
  }

  google(input: { idToken: string; clientType: ClientType }, options?: RequestOptions) {
    return this.client.post<AuthSession>('/auth/google', input, options);
  }

  /** Rotates the refresh token. The old token becomes unusable immediately. */
  refresh(refreshToken: string, options?: RequestOptions) {
    return this.client.post<{ tokens: AuthTokens }>('/auth/refresh', { refreshToken }, options);
  }

  /** Revokes the session the refresh token belongs to. Idempotent. */
  logout(refreshToken: string, options?: RequestOptions) {
    return this.client.post<MessageResult>('/auth/logout', { refreshToken }, options);
  }

  me(options?: RequestOptions) {
    return this.client.get<AuthUser>('/auth/me', options);
  }

  verifyEmail(token: string, options?: RequestOptions) {
    return this.client.post<MessageResult>('/auth/verify-email', { token }, options);
  }

  resendVerification(email: string, options?: RequestOptions) {
    return this.client.post<MessageResult>('/auth/resend-verification', { email }, options);
  }

  forgotPassword(email: string, options?: RequestOptions) {
    return this.client.post<MessageResult>('/auth/forgot-password', { email }, options);
  }

  resetPassword(input: { token: string; password: string }, options?: RequestOptions) {
    return this.client.post<MessageResult>('/auth/reset-password', input, options);
  }
}
