import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { ClientType, Prisma } from '@makhzan/database';
import { ApiErrorCode, type AuthTokens } from '@makhzan/shared';
import { ApiException } from '../../common/errors/api-exception.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { assertCanAuthenticate } from './account-status.js';
import { assertClientAllowed } from './client-access.js';
import { authUserInclude, toAuthUser } from './auth-user.js';
import type { RequestMeta } from './request-meta.js';
import { TokenService } from './token.service.js';

export type RevokeReason = 'logout' | 'reuse_detected' | 'password_reset' | 'account_status';

const invalidRefreshToken = () =>
  new ApiException(401, ApiErrorCode.REFRESH_TOKEN_INVALID, 'Invalid or expired refresh token');

/**
 * Refresh-token lifecycle. Each login creates a *family*; every refresh consumes the current token
 * and issues the next one in the same family. A consumed token that shows up again means it was
 * copied, so the whole family is revoked (attacker and victim are both signed out).
 */
@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly config: AppConfigService,
    private readonly audit: AuditService,
  ) {}

  /** Starts a brand-new session (login). */
  start(userId: string, clientType: ClientType, meta: RequestMeta): Promise<AuthTokens> {
    return this.issue(userId, randomUUID(), clientType, meta, this.prisma);
  }

  /** Exchanges a refresh token for a new token pair, invalidating the one presented. */
  async rotate(
    rawToken: string,
    meta: RequestMeta,
  ): Promise<{ userId: string; tokens: AuthTokens }> {
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.tokens.hashToken(rawToken) },
      include: { user: { include: authUserInclude } },
    });
    if (!record) throw invalidRefreshToken();

    if (record.usedAt) {
      await this.revokeFamily(record.familyId, 'reuse_detected');
      await this.audit.recordSafe({
        actorId: record.userId,
        action: 'auth.refresh_reuse_detected',
        entityType: 'User',
        entityId: record.userId,
        ipAddress: meta.ipAddress,
      });
      throw invalidRefreshToken();
    }
    if (record.revokedAt || record.expiresAt <= new Date()) throw invalidRefreshToken();

    const { user } = record;
    if (user.deletedAt) {
      await this.revokeFamily(record.familyId, 'account_status');
      throw invalidRefreshToken();
    }
    if (user.status !== 'ACTIVE') {
      await this.revokeFamily(record.familyId, 'account_status');
      assertCanAuthenticate(user.status);
    }
    // Role changes take effect here: a session cannot outlive the right to use its client.
    try {
      assertClientAllowed(toAuthUser(user).roles, record.clientType);
    } catch (error) {
      await this.revokeFamily(record.familyId, 'account_status');
      throw error;
    }

    const tokens = await this.prisma.$transaction(async (tx) => {
      // Only one concurrent request can win this conditional update.
      const claimed = await tx.refreshToken.updateMany({
        where: { id: record.id, usedAt: null, revokedAt: null },
        data: { usedAt: new Date() },
      });
      return claimed.count === 1
        ? this.issue(user.id, record.familyId, record.clientType, meta, tx)
        : null;
    });

    if (!tokens) {
      await this.revokeFamily(record.familyId, 'reuse_detected');
      throw invalidRefreshToken();
    }
    return { userId: user.id, tokens };
  }

  /** Revokes the session a refresh token belongs to. Returns the user id, or null if unknown. */
  async revokeByToken(rawToken: string, reason: RevokeReason): Promise<string | null> {
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.tokens.hashToken(rawToken) },
    });
    if (!record) return null;
    await this.revokeFamily(record.familyId, reason);
    return record.userId;
  }

  async revokeFamily(familyId: string, reason: RevokeReason): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  /** Signs a user out everywhere (password reset, suspension). */
  async revokeAllForUser(
    userId: string,
    reason: RevokeReason,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    await (tx ?? this.prisma).refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  /** True while the session's current refresh token is unused, unrevoked and unexpired. */
  async isActive(familyId: string): Promise<boolean> {
    const live = await this.prisma.refreshToken.count({
      where: { familyId, usedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
    });
    return live > 0;
  }

  private async issue(
    userId: string,
    familyId: string,
    clientType: ClientType,
    meta: RequestMeta,
    db: Prisma.TransactionClient,
  ): Promise<AuthTokens> {
    const raw = this.tokens.generateOpaqueToken();
    const expiresAt = new Date(Date.now() + this.config.get('REFRESH_TOKEN_TTL_DAYS') * 86_400_000);
    await db.refreshToken.create({
      data: {
        userId,
        familyId,
        clientType,
        tokenHash: this.tokens.hashToken(raw),
        expiresAt,
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent?.slice(0, 255) ?? null,
      },
    });
    const access = await this.tokens.signAccessToken(userId, familyId);
    return {
      accessToken: access.token,
      tokenType: 'Bearer',
      expiresIn: access.expiresIn,
      refreshToken: raw,
      refreshTokenExpiresAt: expiresAt.toISOString(),
    };
  }
}
