import { Injectable } from '@nestjs/common';
import { Prisma, UserStatus } from '@makhzan/database';
import {
  ApiErrorCode,
  type AuthSession,
  type AuthTokens,
  type MessageResult,
  type RegisterResult,
} from '@makhzan/shared';
import type {
  ForgotPasswordInput,
  GoogleLoginInput,
  LoginInput,
  RegisterInput,
  ResendVerificationInput,
  ResetPasswordInput,
} from '@makhzan/validators';
import { AppConfigService } from '../../config/app-config.service.js';
import { ApiException } from '../../common/errors/api-exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { assertCanAuthenticate } from './account-status.js';
import { assertClientAllowed } from './client-access.js';
import { AccountTokensService } from './account-tokens.service.js';
import { AuthMailer } from './auth-mailer.service.js';
import { authUserInclude, toAuthUser } from './auth-user.js';
import { PasswordService } from './password.service.js';
import type { RequestMeta } from './request-meta.js';
import { SessionsService } from './sessions.service.js';

const invalidCredentials = () =>
  new ApiException(401, ApiErrorCode.INVALID_CREDENTIALS, 'Incorrect email or password');

/** Same body whether or not the account exists, so these endpoints cannot be used to enumerate users. */
const GENERIC_VERIFICATION: MessageResult = {
  message: 'If an unverified account exists for this address, a verification email has been sent.',
};
const GENERIC_RESET: MessageResult = {
  message: 'If an account exists for this address, a password reset email has been sent.',
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionsService,
    private readonly accountTokens: AccountTokensService,
    private readonly mailer: AuthMailer,
    private readonly audit: AuditService,
    private readonly config: AppConfigService,
  ) {}

  /**
   * Creates a PENDING_VERIFICATION account with no roles. Role assignment is a server-side
   * decision (business onboarding / admin), never taken from the request.
   */
  async register(input: RegisterInput, meta: RequestMeta): Promise<RegisterResult> {
    const passwordHash = await this.passwords.hash(input.password);

    try {
      const { user, token } = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email: input.email,
            fullName: input.fullName,
            phone: input.phone ?? null,
            passwordHash,
            status: UserStatus.PENDING_VERIFICATION,
          },
          include: authUserInclude,
        });
        const verificationToken = await this.accountTokens.issueEmailVerification(created.id, tx);
        await this.audit.record(
          {
            actorId: created.id,
            action: 'auth.register',
            entityType: 'User',
            entityId: created.id,
            ipAddress: meta.ipAddress,
          },
          tx,
        );
        return { user: created, token: verificationToken };
      });

      const verificationEmailSent = await this.mailer.sendVerification(user, token);
      return { user: toAuthUser(user), verificationEmailSent };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ApiException(
          409,
          ApiErrorCode.EMAIL_ALREADY_REGISTERED,
          'An account with this email already exists',
        );
      }
      throw error;
    }
  }

  async login(input: LoginInput, meta: RequestMeta): Promise<AuthSession> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      include: authUserInclude,
    });

    if (!user || user.deletedAt || !user.passwordHash) {
      await this.passwords.burn(input.password);
      throw invalidCredentials();
    }
    if (!(await this.passwords.verify(user.passwordHash, input.password))) {
      await this.audit.recordSafe({
        actorId: user.id,
        action: 'auth.login_failed',
        entityType: 'User',
        entityId: user.id,
        ipAddress: meta.ipAddress,
      });
      throw invalidCredentials();
    }

    // Only reveal the account state to someone who proved they know the password.
    assertCanAuthenticate(user.status);
    const authUser = toAuthUser(user);
    assertClientAllowed(authUser.roles, input.clientType);

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const tokens = await this.sessions.start(user.id, input.clientType, meta);
    await this.audit.recordSafe({
      actorId: user.id,
      action: 'auth.login',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta.ipAddress,
    });
    return { user: authUser, tokens };
  }

  /**
   * Google sign-in. The app sends the ID token Google issued; we verify it with Google (signature,
   * expiry and issuer are checked there), require our own OAuth client as the audience and a
   * verified email, then sign in the matching account, creating it on first use. A Google-verified
   * email counts as email verification, so new accounts start ACTIVE (still with no roles).
   */
  async loginWithGoogle(input: GoogleLoginInput, meta: RequestMeta): Promise<AuthSession> {
    const allowed = (this.config.get('GOOGLE_CLIENT_IDS') ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
    if (allowed.length === 0) {
      throw new ApiException(503, ApiErrorCode.BAD_REQUEST, 'Google sign-in is not configured yet');
    }

    const profile = await this.verifyGoogleToken(input.idToken, allowed);
    const email = profile.email.trim().toLowerCase();

    let user = await this.prisma.user.findUnique({ where: { email }, include: authUserInclude });
    if (user?.deletedAt) throw invalidCredentials();

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email,
          fullName: profile.name?.trim() || email.split('@')[0]!,
          status: UserStatus.ACTIVE,
          emailVerifiedAt: new Date(),
        },
        include: authUserInclude,
      });
      await this.audit.recordSafe({
        actorId: user.id,
        action: 'auth.register_google',
        entityType: 'User',
        entityId: user.id,
        ipAddress: meta.ipAddress,
      });
    } else if (user.status === UserStatus.PENDING_VERIFICATION) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { status: UserStatus.ACTIVE, emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
        include: authUserInclude,
      });
    }

    assertCanAuthenticate(user.status);
    const authUser = toAuthUser(user);
    assertClientAllowed(authUser.roles, input.clientType);

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const tokens = await this.sessions.start(user.id, input.clientType, meta);
    await this.audit.recordSafe({
      actorId: user.id,
      action: 'auth.login_google',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta.ipAddress,
    });
    return { user: authUser, tokens };
  }

  /** Asks Google to validate the token, then checks audience, issuer and email verification. */
  private async verifyGoogleToken(
    idToken: string,
    allowedAudiences: string[],
  ): Promise<{ email: string; name?: string }> {
    let claims: Record<string, string> | null = null;
    try {
      const response = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
        { signal: AbortSignal.timeout(8_000) },
      );
      if (response.ok) claims = (await response.json()) as Record<string, string>;
    } catch {
      throw new ApiException(503, ApiErrorCode.BAD_REQUEST, 'Could not reach Google. Try again.');
    }

    const issuerOk = claims?.iss === 'https://accounts.google.com' || claims?.iss === 'accounts.google.com';
    const verified = claims?.email_verified === 'true' || (claims?.email_verified as unknown) === true;
    if (!claims || !issuerOk || !verified || !claims.email || !allowedAudiences.includes(claims.aud ?? '')) {
      throw new ApiException(401, ApiErrorCode.INVALID_CREDENTIALS, 'Google sign-in could not be verified');
    }
    return { email: claims.email, name: claims.name };
  }

  async refresh(refreshToken: string, meta: RequestMeta): Promise<{ tokens: AuthTokens }> {
    const { tokens } = await this.sessions.rotate(refreshToken, meta);
    return { tokens };
  }

  /** Idempotent: an unknown or already-revoked token still yields success (no token oracle). */
  async logout(refreshToken: string, meta: RequestMeta): Promise<MessageResult> {
    const userId = await this.sessions.revokeByToken(refreshToken, 'logout');
    if (userId) {
      await this.audit.recordSafe({
        actorId: userId,
        action: 'auth.logout',
        entityType: 'User',
        entityId: userId,
        ipAddress: meta.ipAddress,
      });
    }
    return { message: 'Signed out' };
  }

  async verifyEmail(token: string, meta: RequestMeta): Promise<MessageResult> {
    await this.prisma.$transaction(async (tx) => {
      const userId = await this.accountTokens.claimEmailVerification(token, tx);
      const user = userId ? await tx.user.findUnique({ where: { id: userId } }) : null;
      if (!user || user.deletedAt) {
        // Throwing inside the transaction rolls the claim back too.
        throw new ApiException(
          400,
          ApiErrorCode.VERIFICATION_TOKEN_INVALID,
          'Invalid or expired verification link',
        );
      }
      await tx.user.update({
        where: { id: user.id },
        data: {
          emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
          // Verification activates new accounts only; it must never lift a suspension.
          status: user.status === UserStatus.PENDING_VERIFICATION ? UserStatus.ACTIVE : user.status,
        },
      });
      await this.audit.record(
        {
          actorId: user.id,
          action: 'auth.email_verified',
          entityType: 'User',
          entityId: user.id,
          ipAddress: meta.ipAddress,
        },
        tx,
      );
    });
    return { message: 'Email verified. You can now sign in.' };
  }

  async resendVerification(input: ResendVerificationInput): Promise<MessageResult> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (
      user &&
      !user.deletedAt &&
      user.status === UserStatus.PENDING_VERIFICATION &&
      !(await this.accountTokens.verificationRecentlySent(user.id))
    ) {
      const token = await this.accountTokens.issueEmailVerification(user.id);
      await this.mailer.sendVerification(user, token);
    }
    return GENERIC_VERIFICATION;
  }

  async forgotPassword(input: ForgotPasswordInput, meta: RequestMeta): Promise<MessageResult> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (
      user &&
      !user.deletedAt &&
      user.status !== UserStatus.DISABLED &&
      !(await this.accountTokens.resetRecentlySent(user.id))
    ) {
      const token = await this.accountTokens.issuePasswordReset(user.id);
      await this.mailer.sendPasswordReset(user, token);
      await this.audit.recordSafe({
        actorId: user.id,
        action: 'auth.password_reset_requested',
        entityType: 'User',
        entityId: user.id,
        ipAddress: meta.ipAddress,
      });
    }
    return GENERIC_RESET;
  }

  /** Sets a new password, consumes the token and signs the user out of every session. */
  async resetPassword(input: ResetPasswordInput, meta: RequestMeta): Promise<MessageResult> {
    const passwordHash = await this.passwords.hash(input.password);

    await this.prisma.$transaction(async (tx) => {
      const userId = await this.accountTokens.claimPasswordReset(input.token, tx);
      const user = userId ? await tx.user.findUnique({ where: { id: userId } }) : null;
      if (!user || user.deletedAt || user.status === UserStatus.DISABLED) {
        throw new ApiException(
          400,
          ApiErrorCode.RESET_TOKEN_INVALID,
          'Invalid or expired reset link',
        );
      }
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, passwordChangedAt: new Date() },
      });
      await tx.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });
      await this.sessions.revokeAllForUser(user.id, 'password_reset', tx);
      await this.audit.record(
        {
          actorId: user.id,
          action: 'auth.password_reset',
          entityType: 'User',
          entityId: user.id,
          ipAddress: meta.ipAddress,
        },
        tx,
      );
    });
    return { message: 'Password updated. Sign in with your new password.' };
  }
}
