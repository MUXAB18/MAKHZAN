import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthSession, AuthUser, MessageResult, RegisterResult } from '@makhzan/shared';
import {
  forgotPasswordSchema,
  googleLoginSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  type ForgotPasswordInput,
  type GoogleLoginInput,
  type LoginInput,
  type RefreshTokenInput,
  type RegisterInput,
  type ResendVerificationInput,
  type ResetPasswordInput,
  type VerifyEmailInput,
} from '@makhzan/validators';
import type { Request } from 'express';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AuthenticatedUser } from './auth-user.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';
import type { RequestMeta } from './request-meta.js';

const perMinute = (limit: number) => ({ default: { limit, ttl: 60_000 } });

const meta = (request: Request): RequestMeta => ({
  ipAddress: request.ip ?? null,
  userAgent: request.headers['user-agent'] ?? null,
});

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle(perMinute(5))
  @Post('register')
  @ApiOperation({ summary: 'Create an account (status PENDING_VERIFICATION, no roles)' })
  register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
    @Req() request: Request,
  ): Promise<RegisterResult> {
    return this.auth.register(body, meta(request));
  }

  @Public()
  @Throttle(perMinute(10))
  @HttpCode(200)
  @Post('login')
  @ApiOperation({ summary: 'Sign in with email and password' })
  login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() request: Request,
  ): Promise<AuthSession> {
    return this.auth.login(body, meta(request));
  }

  @Public()
  @Throttle(perMinute(10))
  @HttpCode(200)
  @Post('google')
  @ApiOperation({ summary: 'Sign in (or sign up) with a Google ID token' })
  google(
    @Body(new ZodValidationPipe(googleLoginSchema)) body: GoogleLoginInput,
    @Req() request: Request,
  ): Promise<AuthSession> {
    return this.auth.loginWithGoogle(body, meta(request));
  }

  @Public()
  @Throttle(perMinute(30))
  @HttpCode(200)
  @Post('refresh')
  @ApiOperation({ summary: 'Rotate the refresh token and get a new access token' })
  refresh(
    @Body(new ZodValidationPipe(refreshTokenSchema)) body: RefreshTokenInput,
    @Req() request: Request,
  ) {
    return this.auth.refresh(body.refreshToken, meta(request));
  }

  @Public()
  @Throttle(perMinute(30))
  @HttpCode(200)
  @Post('logout')
  @ApiOperation({ summary: 'Revoke the session of a refresh token (idempotent)' })
  logout(
    @Body(new ZodValidationPipe(refreshTokenSchema)) body: RefreshTokenInput,
    @Req() request: Request,
  ): Promise<MessageResult> {
    return this.auth.logout(body.refreshToken, meta(request));
  }

  @Get('me')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'The authenticated user with roles and permissions' })
  me(@CurrentUser() user: AuthenticatedUser): AuthUser {
    const { sessionId, ...publicUser } = user; // sessionId is internal
    return publicUser;
  }

  @Public()
  @Throttle(perMinute(10))
  @HttpCode(200)
  @Post('verify-email')
  @ApiOperation({ summary: 'Confirm an email address with the emailed token' })
  verifyEmail(
    @Body(new ZodValidationPipe(verifyEmailSchema)) body: VerifyEmailInput,
    @Req() request: Request,
  ): Promise<MessageResult> {
    return this.auth.verifyEmail(body.token, meta(request));
  }

  @Public()
  @Throttle(perMinute(3))
  @HttpCode(202)
  @Post('resend-verification')
  @ApiOperation({ summary: 'Re-send the verification email (same response for unknown addresses)' })
  resendVerification(
    @Body(new ZodValidationPipe(resendVerificationSchema)) body: ResendVerificationInput,
  ): Promise<MessageResult> {
    return this.auth.resendVerification(body);
  }

  @Public()
  @Throttle(perMinute(3))
  @HttpCode(202)
  @Post('forgot-password')
  @ApiOperation({ summary: 'Request a password reset email (same response for unknown addresses)' })
  forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordInput,
    @Req() request: Request,
  ): Promise<MessageResult> {
    return this.auth.forgotPassword(body, meta(request));
  }

  @Public()
  @Throttle(perMinute(5))
  @HttpCode(200)
  @Post('reset-password')
  @ApiOperation({ summary: 'Set a new password with the emailed token; signs out all sessions' })
  resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordInput,
    @Req() request: Request,
  ): Promise<MessageResult> {
    return this.auth.resetPassword(body, meta(request));
  }
}
