import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://u@localhost:5432/db',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
};

describe('validateEnv', () => {
  it('applies safe defaults', () => {
    expect(validateEnv(base)).toMatchObject({
      ACCESS_TOKEN_TTL_SECONDS: 900,
      REFRESH_TOKEN_TTL_DAYS: 30,
      RATE_LIMIT_ENABLED: true,
      EMAIL_PROVIDER: 'none',
      TRUST_PROXY: false,
      APP_BASE_URL: 'http://localhost:3000',
    });
  });

  it('requires a JWT secret of at least 32 characters, without echoing it', () => {
    expect(() => validateEnv({ DATABASE_URL: base.DATABASE_URL })).toThrow(/JWT_ACCESS_SECRET/);
    const weak = 'short-secret-value';
    try {
      validateEnv({ ...base, JWT_ACCESS_SECRET: weak });
      expect.unreachable();
    } catch (error) {
      expect(String(error)).toMatch(/at least 32/);
      expect(String(error)).not.toContain(weak);
    }
  });

  it('refuses to disable rate limiting in production', () => {
    expect(() =>
      validateEnv({ ...base, NODE_ENV: 'production', RATE_LIMIT_ENABLED: 'false' }),
    ).toThrow(/RATE_LIMIT_ENABLED/);
    expect(
      validateEnv({ ...base, NODE_ENV: 'test', RATE_LIMIT_ENABLED: 'false' }).RATE_LIMIT_ENABLED,
    ).toBe(false);
  });

  it('requires SMTP settings only when EMAIL_PROVIDER=smtp, and credentials as a pair', () => {
    expect(() => validateEnv({ ...base, EMAIL_PROVIDER: 'smtp' })).toThrow(
      /SMTP_HOST[\s\S]*SMTP_PORT|EMAIL_FROM/,
    );
    const smtp = {
      ...base,
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      EMAIL_FROM: 'Makhzan <no-reply@example.com>',
    };
    expect(validateEnv(smtp).SMTP_PORT).toBe(587);
    expect(() => validateEnv({ ...smtp, SMTP_USER: 'user' })).toThrow(/together/);
    expect(validateEnv({ ...smtp, SMTP_USER: 'user', SMTP_PASSWORD: 'pw' }).SMTP_USER).toBe('user');
  });

  it('parses TRUST_PROXY as boolean or hop count and rejects junk', () => {
    expect(validateEnv({ ...base, TRUST_PROXY: 'true' }).TRUST_PROXY).toBe(true);
    expect(validateEnv({ ...base, TRUST_PROXY: '2' }).TRUST_PROXY).toBe(2);
    expect(() => validateEnv({ ...base, TRUST_PROXY: 'maybe' })).toThrow(/TRUST_PROXY/);
  });

  it('bounds token lifetimes', () => {
    expect(() => validateEnv({ ...base, ACCESS_TOKEN_TTL_SECONDS: '86400' })).toThrow(
      /ACCESS_TOKEN_TTL_SECONDS/,
    );
  });

  it('treats empty values (as copied from .env.example) as unset', () => {
    const env = validateEnv({
      ...base,
      SMTP_HOST: '',
      SMTP_PORT: '587',
      SMTP_SECURE: '',
      SMTP_USER: '',
      SMTP_PASSWORD: '',
      EMAIL_FROM: '',
    });
    expect(env.SMTP_SECURE).toBeUndefined();
    expect(env.EMAIL_PROVIDER).toBe('none');
    expect(() => validateEnv({ DATABASE_URL: base.DATABASE_URL, JWT_ACCESS_SECRET: '' })).toThrow(
      /JWT_ACCESS_SECRET is required/,
    );
  });
});
