import { describe, expect, it } from 'vitest';
import {
  loginSchema,
  newPasswordSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
} from './index';

const valid = {
  email: ' New.User@Example.COM ',
  password: 'correct-horse-9',
  fullName: ' Ali Khan ',
};

describe('registerSchema', () => {
  it('normalizes input and ignores optional phone when empty', () => {
    expect(registerSchema.parse({ ...valid, phone: '' })).toEqual({
      email: 'new.user@example.com',
      password: 'correct-horse-9',
      fullName: 'Ali Khan',
      phone: undefined,
    });
  });

  it('never accepts role / status / permission fields from the client', () => {
    const parsed = registerSchema.parse({
      ...valid,
      role: 'ADMIN',
      status: 'ACTIVE',
      roles: ['ADMIN'],
    });
    expect(parsed).not.toHaveProperty('role');
    expect(parsed).not.toHaveProperty('status');
    expect(parsed).not.toHaveProperty('roles');
  });

  it('rejects a password equal to the email', () => {
    expect(
      registerSchema.safeParse({
        ...valid,
        email: 'abcdefghij1@x.co',
        password: 'abcdefghij1@x.co',
      }).success,
    ).toBe(false);
  });
});

describe('newPasswordSchema', () => {
  it.each([
    ['too short', 'abc1'],
    ['no digit', 'abcdefghijkl'],
    ['no letter', '1234567890123'],
    ['too long', 'a1'.repeat(70)],
  ])('rejects %s', (_label, value) => {
    expect(newPasswordSchema.safeParse(value).success).toBe(false);
  });

  it('accepts a long passphrase with spaces', () => {
    expect(newPasswordSchema.safeParse('correct horse battery 9').success).toBe(true);
  });
});

describe('other auth schemas', () => {
  it('login does not enforce the new-password policy', () => {
    const base = { email: 'a@b.co', clientType: 'WEB' };
    expect(loginSchema.safeParse({ ...base, password: 'x' }).success).toBe(true);
    expect(loginSchema.safeParse({ ...base, password: '' }).success).toBe(false);
  });

  it('login requires a known client type', () => {
    const base = { email: 'a@b.co', password: 'x' };
    expect(loginSchema.safeParse(base).success).toBe(false);
    expect(loginSchema.safeParse({ ...base, clientType: 'TV' }).success).toBe(false);
    for (const clientType of ['MOBILE', 'WEB', 'ADMIN']) {
      expect(loginSchema.safeParse({ ...base, clientType }).success).toBe(true);
    }
  });

  it('rejects short or missing tokens', () => {
    expect(refreshTokenSchema.safeParse({ refreshToken: 'short' }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token: 'x'.repeat(30), password: 'weak' }).success).toBe(
      false,
    );
  });
});
