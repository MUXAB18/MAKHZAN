import { z } from 'zod';
import { newPasswordSchema, opaqueTokenSchema, PASSWORD_MAX_LENGTH } from './auth';
import { emailSchema, phoneSchema } from './common';
import { requiredText } from './form';

/**
 * Form-level schemas shared by the web, admin and mobile apps. They add what only a form needs
 * (password confirmation, terms) on top of the API schemas in `auth.ts`, so client-side rules can
 * never be looser than the server's. Fields are plain strings/booleans so react-hook-form can bind
 * them directly; the API re-validates everything.
 */

const confirmation = (message = 'Passwords do not match') => ({
  path: ['confirmPassword'],
  message,
});

const optionalPhone = z
  .string()
  .trim()
  .refine(
    (v) => v === '' || phoneSchema.safeParse(v).success,
    'Use international format, e.g. +923001234567',
  );

export const loginFormSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(PASSWORD_MAX_LENGTH, 'Invalid password'),
});
export type LoginFormValues = z.input<typeof loginFormSchema>;

export const registerFormSchema = z
  .object({
    fullName: requiredText('Full name', { max: 120 }),
    email: emailSchema,
    phone: optionalPhone,
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    acceptTerms: z.boolean().refine((v) => v === true, 'You must accept the terms to continue'),
  })
  .refine((v) => v.password === v.confirmPassword, confirmation())
  .refine((v) => v.password.toLowerCase() !== v.email, {
    path: ['password'],
    message: 'Password must not be your email address',
  });
export type RegisterFormValues = z.input<typeof registerFormSchema>;

/** The body `POST /auth/register` expects (an empty phone is simply omitted). */
export function toRegisterRequest(values: z.output<typeof registerFormSchema>) {
  return {
    email: values.email,
    password: values.password,
    fullName: values.fullName,
    ...(values.phone ? { phone: values.phone } : {}),
  };
}

export const forgotPasswordFormSchema = z.object({ email: emailSchema });
export type ForgotPasswordFormValues = z.input<typeof forgotPasswordFormSchema>;

export const resetPasswordFormSchema = z
  .object({
    token: opaqueTokenSchema,
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((v) => v.password === v.confirmPassword, confirmation());
export type ResetPasswordFormValues = z.input<typeof resetPasswordFormSchema>;

export const verifyEmailFormSchema = z.object({ token: opaqueTokenSchema });
export const resendVerificationFormSchema = z.object({ email: emailSchema });
