import { ClientType } from '@makhzan/shared';
import { z } from 'zod';
import { emailSchema, phoneSchema } from './common';
import { optionalField, requiredText } from './form';

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

/**
 * Password policy for NEW passwords (registration, reset): length first (NIST SP 800-63B), plus a
 * letter and a digit to rule out trivial choices. Do NOT apply it on login - existing users must
 * always be able to submit what they typed.
 */
export const newPasswordSchema = z
  .string({ error: 'Password is required' })
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

/** Opaque one-time tokens (refresh / email verification / password reset). */
export const opaqueTokenSchema = z
  .string({ error: 'Token is required' })
  .min(20, 'Invalid token')
  .max(512, 'Invalid token');

/** Role, status and permissions are deliberately absent: they are never accepted from clients. */
export const registerSchema = z
  .object({
    email: emailSchema,
    password: newPasswordSchema,
    fullName: requiredText('Full name', { max: 120 }),
    phone: optionalField(phoneSchema),
  })
  .refine((value) => value.password.toLowerCase() !== value.email, {
    path: ['password'],
    message: 'Password must not be your email address',
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const clientTypeSchema = z.enum(Object.values(ClientType) as [ClientType, ...ClientType[]], {
  error: 'Unknown client type',
});

export const loginSchema = z.object({
  email: emailSchema,
  /** The application signing in. The server only lets each kind of account use its own clients. */
  clientType: clientTypeSchema,
  password: z
    .string({ error: 'Password is required' })
    .min(1, 'Password is required')
    .max(PASSWORD_MAX_LENGTH, 'Invalid password'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const googleLoginSchema = z.object({
  /** The Google ID token (a JWT) obtained by the app after the user picks their Google account. */
  idToken: z.string({ error: 'Google sign-in failed' }).min(20, 'Google sign-in failed').max(4096, 'Google sign-in failed'),
  clientType: clientTypeSchema,
});
export type GoogleLoginInput = z.infer<typeof googleLoginSchema>;

export const refreshTokenSchema = z.object({ refreshToken: opaqueTokenSchema });
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export const verifyEmailSchema = z.object({ token: opaqueTokenSchema });
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const resendVerificationSchema = z.object({ email: emailSchema });
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: opaqueTokenSchema,
  password: newPasswordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
