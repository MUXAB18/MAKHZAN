import { describe, expect, it } from 'vitest';
import {
  forgotPasswordFormSchema,
  loginFormSchema,
  registerFormSchema,
  resetPasswordFormSchema,
  toRegisterRequest,
} from './index';

const valid = {
  fullName: 'Amina Khan',
  email: 'Amina@Example.com',
  phone: '',
  password: 'correct-horse-9',
  confirmPassword: 'correct-horse-9',
  acceptTerms: true,
};
const messages = (result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) => Object.fromEntries((result.error?.issues ?? []).map((i) => [i.path.join('.'), i.message]));

describe('registerFormSchema', () => {
  it('accepts a complete form, normalises the email and omits an empty phone', () => {
    const parsed = registerFormSchema.parse(valid);
    expect(parsed.email).toBe('amina@example.com');
    expect(toRegisterRequest(parsed)).toEqual({
      email: 'amina@example.com',
      password: 'correct-horse-9',
      fullName: 'Amina Khan',
    });
    expect(
      toRegisterRequest(registerFormSchema.parse({ ...valid, phone: '+923001234567' })).phone,
    ).toBe('+923001234567');
  });

  it('reports each problem on its own field', () => {
    const errors = messages(
      registerFormSchema.safeParse({
        ...valid,
        fullName: '',
        email: 'nope',
        phone: '0300',
        password: 'short',
        confirmPassword: 'other',
        acceptTerms: false,
      }),
    );
    expect(Object.keys(errors).sort()).toEqual([
      'acceptTerms',
      'confirmPassword',
      'email',
      'fullName',
      'password',
      'phone',
    ]);
  });

  it('applies the backend password policy and checks the confirmation', () => {
    expect(
      registerFormSchema.safeParse({
        ...valid,
        password: 'alllettersnodigit',
        confirmPassword: 'alllettersnodigit',
      }).success,
    ).toBe(false);
    expect(
      registerFormSchema.safeParse({
        ...valid,
        password: '1234567890',
        confirmPassword: '1234567890',
      }).success,
    ).toBe(false);
    expect(
      messages(registerFormSchema.safeParse({ ...valid, confirmPassword: 'different-9999' })),
    ).toEqual({ confirmPassword: 'Passwords do not match' });
    expect(
      messages(
        registerFormSchema.safeParse({
          ...valid,
          email: 'a1b2c3d4e5@x.co',
          password: 'a1b2c3d4e5@x.co',
          confirmPassword: 'a1b2c3d4e5@x.co',
        }),
      ),
    ).toHaveProperty('password');
  });
});

describe('other auth forms', () => {
  it('login requires both fields but never applies the new-password policy', () => {
    expect(loginFormSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(loginFormSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
    expect(loginFormSchema.safeParse({ email: 'bad', password: 'x' }).success).toBe(false);
  });

  it('forgot-password needs a valid email; reset needs token, policy and matching confirmation', () => {
    expect(forgotPasswordFormSchema.safeParse({ email: 'a@b.co' }).success).toBe(true);
    expect(forgotPasswordFormSchema.safeParse({ email: '' }).success).toBe(false);
    const token = 'x'.repeat(40);
    expect(
      resetPasswordFormSchema.safeParse({
        token,
        password: 'new-password-9',
        confirmPassword: 'new-password-9',
      }).success,
    ).toBe(true);
    expect(
      resetPasswordFormSchema.safeParse({
        token: 'short',
        password: 'new-password-9',
        confirmPassword: 'new-password-9',
      }).success,
    ).toBe(false);
    expect(
      resetPasswordFormSchema.safeParse({
        token,
        password: 'new-password-9',
        confirmPassword: 'nope',
      }).success,
    ).toBe(false);
  });
});
