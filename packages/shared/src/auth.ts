import type { IsoDateString, Id } from './common';
import type { UserStatus } from './enums';

/** The authenticated user as returned by the API. Never contains credentials or token hashes. */
export interface AuthUser {
  id: Id;
  email: string;
  fullName: string;
  phone: string | null;
  status: UserStatus;
  emailVerifiedAt: IsoDateString | null;
  /** Role keys, e.g. `ADMIN`. Always derived server-side. */
  roles: string[];
  /** Permission keys granted by those roles, e.g. `business:verify`. */
  permissions: string[];
  createdAt: IsoDateString;
}

export interface AuthTokens {
  /** Short-lived JWT. Send as `Authorization: Bearer <accessToken>`. */
  accessToken: string;
  tokenType: 'Bearer';
  /** Access token lifetime in seconds. */
  expiresIn: number;
  /** Opaque, single-use refresh token. Store only in secure storage (httpOnly cookie / Keychain). */
  refreshToken: string;
  refreshTokenExpiresAt: IsoDateString;
}

/** Response of `POST /auth/login`. */
export interface AuthSession {
  user: AuthUser;
  tokens: AuthTokens;
}

/** Response of `POST /auth/register`. No tokens: the email must be verified before first sign-in. */
export interface RegisterResult {
  user: AuthUser;
  /** True when a verification email was handed to the email provider. */
  verificationEmailSent: boolean;
}

/** Generic acknowledgement used by endpoints that must not reveal whether an account exists. */
export interface MessageResult {
  message: string;
}
