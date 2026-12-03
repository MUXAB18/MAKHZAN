import { Injectable } from '@nestjs/common';
import type { Prisma } from '@makhzan/database';
import { AppConfigService } from '../../config/app-config.service.js';
import { PrismaService } from '../../database/prisma.service.js';
import { TokenService } from './token.service.js';

/** Minimum gap between two emails of the same kind to the same user (anti-spam). */
const COOLDOWN_MS = 60_000;

/**
 * Single-use emailed tokens (email verification, password reset). Only the SHA-256 hash is
 * stored; at most one unused token per user and kind is valid at a time.
 */
@Injectable()
export class AccountTokensService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly config: AppConfigService,
  ) {}

  // ── email verification ──────────────────────────────────────────────

  async issueEmailVerification(
    userId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<string> {
    const raw = this.tokens.generateOpaqueToken();
    await tx.emailVerificationToken.deleteMany({ where: { userId, usedAt: null } });
    await tx.emailVerificationToken.create({
      data: {
        userId,
        tokenHash: this.tokens.hashToken(raw),
        expiresAt: new Date(
          Date.now() + this.config.get('EMAIL_VERIFICATION_TTL_HOURS') * 3_600_000,
        ),
      },
    });
    return raw;
  }

  async verificationRecentlySent(userId: string): Promise<boolean> {
    const latest = await this.prisma.emailVerificationToken.findFirst({
      where: { userId, createdAt: { gt: new Date(Date.now() - COOLDOWN_MS) } },
      select: { id: true },
    });
    return latest !== null;
  }

  /** Atomically consumes a valid token. Returns the owner, or null if invalid/expired/already used. */
  async claimEmailVerification(raw: string, tx: Prisma.TransactionClient): Promise<string | null> {
    const record = await tx.emailVerificationToken.findUnique({
      where: { tokenHash: this.tokens.hashToken(raw) },
    });
    if (!record || record.usedAt || record.expiresAt <= new Date()) return null;
    const claimed = await tx.emailVerificationToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    return claimed.count === 1 ? record.userId : null;
  }

  // ── password reset ──────────────────────────────────────────────────

  async issuePasswordReset(userId: string): Promise<string> {
    const raw = this.tokens.generateOpaqueToken();
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.deleteMany({ where: { userId, usedAt: null } }),
      this.prisma.passwordResetToken.create({
        data: {
          userId,
          tokenHash: this.tokens.hashToken(raw),
          expiresAt: new Date(Date.now() + this.config.get('PASSWORD_RESET_TTL_MINUTES') * 60_000),
        },
      }),
    ]);
    return raw;
  }

  async resetRecentlySent(userId: string): Promise<boolean> {
    const latest = await this.prisma.passwordResetToken.findFirst({
      where: { userId, createdAt: { gt: new Date(Date.now() - COOLDOWN_MS) } },
      select: { id: true },
    });
    return latest !== null;
  }

  async claimPasswordReset(raw: string, tx: Prisma.TransactionClient): Promise<string | null> {
    const record = await tx.passwordResetToken.findUnique({
      where: { tokenHash: this.tokens.hashToken(raw) },
    });
    if (!record || record.usedAt || record.expiresAt <= new Date()) return null;
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    return claimed.count === 1 ? record.userId : null;
  }
}
