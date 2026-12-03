import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import type { AppConfigService } from '../../config/app-config.service.js';
import { TokenService } from './token.service.js';

const SECRET = 'unit-test-secret-that-is-longer-than-32-chars';
const config = (ttl = 900): AppConfigService =>
  ({
    get: (key: string) => ({ JWT_ACCESS_SECRET: SECRET, ACCESS_TOKEN_TTL_SECONDS: ttl })[key],
  }) as unknown as AppConfigService;

describe('TokenService', () => {
  const tokens = new TokenService(config());

  it('round-trips subject and session id', async () => {
    const { token, expiresIn } = await tokens.signAccessToken('user-1', 'session-1');
    expect(expiresIn).toBe(900);
    await expect(tokens.verifyAccessToken(token)).resolves.toEqual({
      userId: 'user-1',
      sessionId: 'session-1',
    });
  });

  it('embeds no roles, status or email (those are read from the database)', async () => {
    const { token } = await tokens.signAccessToken('user-1', 'session-1');
    const payload = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString());
    expect(Object.keys(payload).sort()).toEqual(['aud', 'exp', 'iat', 'iss', 'jti', 'sid', 'sub']);
  });

  it('issues a distinct token every time', async () => {
    const [a, b] = await Promise.all([
      tokens.signAccessToken('u', 's'),
      tokens.signAccessToken('u', 's'),
    ]);
    expect(a.token).not.toBe(b.token);
  });

  it('rejects the "none" algorithm, other algorithms and tokens missing claims', async () => {
    const key = new TextEncoder().encode(SECRET);
    const noClaims = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('makhzan-api')
      .setAudience('makhzan')
      .setExpirationTime('5m')
      .sign(key);
    const hs512 = await new SignJWT({ sid: 's' })
      .setProtectedHeader({ alg: 'HS512' })
      .setSubject('u')
      .setIssuer('makhzan-api')
      .setAudience('makhzan')
      .setExpirationTime('5m')
      .sign(key);
    const none = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from('{"sub":"u","sid":"s"}').toString('base64url')}.`;
    for (const token of [noClaims, hs512, none]) {
      await expect(tokens.verifyAccessToken(token)).rejects.toMatchObject({ status: 401 });
    }
  });

  it('rejects tokens for another audience or issuer', async () => {
    const key = new TextEncoder().encode(SECRET);
    const wrong = await new SignJWT({ sid: 's' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('u')
      .setIssuer('someone-else')
      .setAudience('makhzan')
      .setExpirationTime('5m')
      .sign(key);
    await expect(tokens.verifyAccessToken(wrong)).rejects.toMatchObject({ status: 401 });
  });

  it('generates 256-bit URL-safe opaque tokens and hashes them deterministically', () => {
    const a = tokens.generateOpaqueToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(tokens.generateOpaqueToken()).not.toBe(a);
    expect(tokens.hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(tokens.hashToken(a)).toBe(tokens.hashToken(a));
    expect(tokens.hashToken(a)).not.toContain(a);
  });
});
