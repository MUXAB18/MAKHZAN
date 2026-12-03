import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ApiErrorCode } from '@makhzan/shared';
import { SignJWT, errors, jwtVerify } from 'jose';
import { ApiException } from '../../common/errors/api-exception.js';
import { AppConfigService } from '../../config/app-config.service.js';

const ISSUER = 'makhzan-api';
const AUDIENCE = 'makhzan';

export interface AccessTokenClaims {
  userId: string;
  /** Refresh-token family id; lets logout/revocation kill access tokens immediately. */
  sessionId: string;
}

@Injectable()
export class TokenService {
  private readonly key: Uint8Array;
  private readonly ttlSeconds: number;

  constructor(config: AppConfigService) {
    this.key = new TextEncoder().encode(config.get('JWT_ACCESS_SECRET'));
    this.ttlSeconds = config.get('ACCESS_TOKEN_TTL_SECONDS');
  }

  /** Short-lived HS256 JWT. Carries identity only: roles and status are always read from the database. */
  async signAccessToken(
    userId: string,
    sessionId: string,
  ): Promise<{ token: string; expiresIn: number }> {
    const token = await new SignJWT({ sid: sessionId })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setJti(randomUUID())
      .setSubject(userId)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${this.ttlSeconds}s`)
      .sign(this.key);
    return { token, expiresIn: this.ttlSeconds };
  }

  async verifyAccessToken(token: string): Promise<AccessTokenClaims> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        issuer: ISSUER,
        audience: AUDIENCE,
        algorithms: ['HS256'],
      });
      if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string')
        throw new Error('claims');
      return { userId: payload.sub, sessionId: payload.sid };
    } catch (error) {
      const message =
        error instanceof errors.JWTExpired ? 'Access token expired' : 'Invalid access token';
      throw new ApiException(401, ApiErrorCode.ACCESS_TOKEN_INVALID, message);
    }
  }

  /** 256 bits from the OS CSPRNG, URL-safe. Returned to the client/emailed once. */
  generateOpaqueToken(): string {
    return randomBytes(32).toString('base64url');
  }

  /**
   * SHA-256 is appropriate here (not a slow KDF) because the input is 256 bits of randomness, so
   * there is nothing to brute-force; the database never holds a usable token.
   */
  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
