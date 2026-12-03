import { createHash } from 'node:crypto';
import { Controller, Get } from '@nestjs/common';
import { SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  TEST_PASSWORD,
  createActiveUser,
  createTestApp,
  login,
  type TestContext,
} from '../../test/test-app.js';
import { RequirePermissions } from './decorators/authorization.decorator.js';

/** Test-only route used to prove permission checks use server-side roles. */
@Controller('rbac-probe')
class RbacProbeController {
  @Get()
  @RequirePermissions('business:verify')
  probe() {
    return { ok: true };
  }
}

let ctx: TestContext;
const api = (path: string) => `/api/v1${path}`;

beforeAll(async () => {
  ctx = await createTestApp({ controllers: [RbacProbeController] });
});
afterAll(async () => {
  await ctx.cleanup();
});

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

describe('registration', () => {
  it('creates a PENDING_VERIFICATION account with no roles, hashed password and a verification email', async () => {
    const email = ctx.email('reg');
    const res = await ctx
      .http()
      .post(api('/auth/register'))
      // A hostile client tries to choose its own privileges:
      .send({
        email,
        password: TEST_PASSWORD,
        fullName: 'Reg User',
        role: 'ADMIN',
        roles: ['ADMIN'],
        status: 'ACTIVE',
      })
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({
      email,
      status: 'PENDING_VERIFICATION',
      roles: [],
      permissions: [],
    });
    expect(res.body.data.verificationEmailSent).toBe(true);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|argon2/i);

    const stored = await ctx.prisma.user.findUniqueOrThrow({ where: { email } });
    expect(stored.status).toBe('PENDING_VERIFICATION');
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored.passwordHash).not.toContain(TEST_PASSWORD);
    expect(await ctx.prisma.userRole.count({ where: { userId: stored.id } })).toBe(0);

    // Only the SHA-256 of the emailed token is stored.
    const emailed = ctx.mail.latestToken(email);
    const rows = await ctx.prisma.emailVerificationToken.findMany({ where: { userId: stored.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.tokenHash).toBe(sha256(emailed));
    expect(rows[0]?.tokenHash).not.toBe(emailed);
  });

  it('rejects a duplicate email (case-insensitively) with 409', async () => {
    const email = ctx.email('dup');
    const body = { email, password: TEST_PASSWORD, fullName: 'Dup' };
    await ctx.http().post(api('/auth/register')).send(body).expect(201);

    const again = await ctx
      .http()
      .post(api('/auth/register'))
      .send({ ...body, email: email.toUpperCase() })
      .expect(409);
    expect(again.body).toMatchObject({
      success: false,
      error: { code: 'EMAIL_ALREADY_REGISTERED' },
    });
    expect(await ctx.prisma.user.count({ where: { email } })).toBe(1);
  });

  it('rejects weak passwords and malformed input with 400 VALIDATION_FAILED', async () => {
    for (const body of [
      { email: ctx.email('weak'), password: 'short1', fullName: 'X' },
      { email: ctx.email('weak'), password: 'nodigitsatallhere', fullName: 'X' },
      { email: 'not-an-email', password: TEST_PASSWORD, fullName: 'X' },
      { email: ctx.email('weak'), password: TEST_PASSWORD, fullName: '' },
    ]) {
      const res = await ctx.http().post(api('/auth/register')).send(body).expect(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    }
  });
});

describe('email verification', () => {
  it('blocks sign-in until verified, then activates the account; the token is single-use', async () => {
    const email = ctx.email('verify');
    await ctx
      .http()
      .post(api('/auth/register'))
      .send({ email, password: TEST_PASSWORD, fullName: 'V' })
      .expect(201);

    const before = await login(ctx, email);
    expect(before.status).toBe(403);
    expect(before.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    const token = ctx.mail.latestToken(email);
    await ctx.http().post(api('/auth/verify-email')).send({ token }).expect(200);
    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { email } });
    expect(user.status).toBe('ACTIVE');
    expect(user.emailVerifiedAt).not.toBeNull();

    const reuse = await ctx.http().post(api('/auth/verify-email')).send({ token }).expect(400);
    expect(reuse.body.error.code).toBe('VERIFICATION_TOKEN_INVALID');
    // A verified account without a role may sign in to customer clients (to create a business).
    expect((await login(ctx, email)).status).toBe(200);
  });

  it('rejects unknown and expired tokens', async () => {
    await ctx
      .http()
      .post(api('/auth/verify-email'))
      .send({ token: 'x'.repeat(43) })
      .expect(400);

    const email = ctx.email('expired');
    await ctx
      .http()
      .post(api('/auth/register'))
      .send({ email, password: TEST_PASSWORD, fullName: 'E' })
      .expect(201);
    await ctx.prisma.emailVerificationToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
      where: { user: { email } },
    });
    await ctx
      .http()
      .post(api('/auth/verify-email'))
      .send({ token: ctx.mail.latestToken(email) })
      .expect(400);
  });

  it('verification never lifts a suspension', async () => {
    const email = ctx.email('suspended-verify');
    await ctx
      .http()
      .post(api('/auth/register'))
      .send({ email, password: TEST_PASSWORD, fullName: 'S' })
      .expect(201);
    await ctx.prisma.user.update({ where: { email }, data: { status: 'SUSPENDED' } });
    await ctx
      .http()
      .post(api('/auth/verify-email'))
      .send({ token: ctx.mail.latestToken(email) })
      .expect(200);
    expect((await ctx.prisma.user.findUniqueOrThrow({ where: { email } })).status).toBe(
      'SUSPENDED',
    );
  });

  it('resend-verification answers identically for unknown addresses, honors the cooldown, and invalidates the old token', async () => {
    const unknown = await ctx
      .http()
      .post(api('/auth/resend-verification'))
      .send({ email: ctx.email('ghost') })
      .expect(202);

    const email = ctx.email('resend');
    await ctx
      .http()
      .post(api('/auth/register'))
      .send({ email, password: TEST_PASSWORD, fullName: 'R' })
      .expect(201);
    const first = ctx.mail.latestToken(email);

    const known = await ctx
      .http()
      .post(api('/auth/resend-verification'))
      .send({ email })
      .expect(202);
    expect(known.body.data).toEqual(unknown.body.data); // no account enumeration
    expect(ctx.mail.to(email)).toHaveLength(1); // cooldown: registration mail was < 60s ago

    await ctx.prisma.emailVerificationToken.updateMany({
      data: { createdAt: new Date(Date.now() - 120_000) },
      where: { user: { email } },
    });
    await ctx.http().post(api('/auth/resend-verification')).send({ email }).expect(202);
    expect(ctx.mail.to(email)).toHaveLength(2);
    await ctx.http().post(api('/auth/verify-email')).send({ token: first }).expect(400); // replaced
    await ctx
      .http()
      .post(api('/auth/verify-email'))
      .send({ token: ctx.mail.latestToken(email) })
      .expect(200);
  });
});

describe('login', () => {
  it('signs in with correct credentials and returns tokens without secrets', async () => {
    const { email } = await createActiveUser(ctx, 'login');
    const res = await login(ctx, email);
    expect(res.status).toBe(200);
    const { user, tokens } = res.body.data;
    expect(user.email).toBe(email);
    expect(tokens).toMatchObject({ tokenType: 'Bearer', expiresIn: 900 });
    expect(tokens.accessToken.split('.')).toHaveLength(3);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|argon2/i);

    // Refresh token is stored only as a hash.
    const rows = await ctx.prisma.refreshToken.findMany({ where: { user: { email } } });
    expect(rows.map((r) => r.tokenHash)).toContain(sha256(tokens.refreshToken));
    expect(rows.map((r) => r.tokenHash)).not.toContain(tokens.refreshToken);
    expect(
      (await ctx.prisma.user.findUniqueOrThrow({ where: { email } })).lastLoginAt,
    ).not.toBeNull();
    expect(
      await ctx.prisma.auditLog.count({ where: { action: 'auth.login', actor: { email } } }),
    ).toBe(1);
  });

  it('rejects an incorrect password and an unknown email with the same 401 response', async () => {
    const { email } = await createActiveUser(ctx, 'badpw');
    const wrong = await login(ctx, email, 'definitely-the-wrong-1');
    const unknown = await login(ctx, ctx.email('nobody'), 'definitely-the-wrong-1');
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error).toEqual(unknown.body.error);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(
      await ctx.prisma.auditLog.count({ where: { action: 'auth.login_failed', actor: { email } } }),
    ).toBe(1);
  });
});

describe('protected routes and access tokens', () => {
  it('GET /auth/me returns the user for a valid token and requires one', async () => {
    const { email } = await createActiveUser(ctx, 'me');
    const { tokens } = (await login(ctx, email)).body.data;

    const me = await ctx.http().get(api('/auth/me')).set(bearer(tokens.accessToken)).expect(200);
    expect(me.body.data).toMatchObject({
      email,
      status: 'ACTIVE',
      roles: ['BUYER'],
      permissions: [],
    });
    expect(me.body.data).not.toHaveProperty('sessionId');
    expect(me.body.data).not.toHaveProperty('passwordHash');

    const none = await ctx.http().get(api('/auth/me')).expect(401);
    expect(none.body.error.code).toBe('UNAUTHORIZED');
    await ctx
      .http()
      .get(api('/auth/me'))
      .set('Authorization', `Basic ${tokens.accessToken}`)
      .expect(401);
  });

  it('rejects malformed, tampered, wrongly-signed and expired access tokens', async () => {
    const { email } = await createActiveUser(ctx, 'badtoken');
    const { user, tokens } = (await login(ctx, email)).body.data;

    const reject = async (token: string, message?: string) => {
      const res = await ctx.http().get(api('/auth/me')).set(bearer(token)).expect(401);
      expect(res.body.error.code).toBe('ACCESS_TOKEN_INVALID');
      if (message) expect(res.body.error.message).toBe(message);
    };

    await reject('not.a.jwt');
    const [h, p, s] = (tokens.accessToken as string).split('.');
    await reject(`${h}.${p}.${s?.slice(0, -2)}xx`); // signature tampered

    const claims = JSON.parse(Buffer.from(p ?? '', 'base64url').toString());
    const forge = (secret: string, exp: number) =>
      new SignJWT({ sid: claims.sid })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(user.id)
        .setIssuer('makhzan-api')
        .setAudience('makhzan')
        .setIssuedAt(exp - 900)
        .setExpirationTime(exp)
        .sign(new TextEncoder().encode(secret));

    const testSecret = 'test-only-secret-that-is-at-least-32-chars-long';
    await reject(
      await forge(
        'some-other-secret-that-is-32-characters-long!',
        Math.floor(Date.now() / 1000) + 600,
      ),
    ); // wrong key
    await reject(
      await forge(testSecret, Math.floor(Date.now() / 1000) - 60),
      'Access token expired',
    ); // expired
    // Sanity: the same forge with the right key and a future expiry IS accepted, so the failures above are real.
    await ctx
      .http()
      .get(api('/auth/me'))
      .set(bearer(await forge(testSecret, Math.floor(Date.now() / 1000) + 600)))
      .expect(200);
  });
});

describe('refresh tokens', () => {
  it('rotates: returns a new pair and the old refresh token stops working', async () => {
    const { email } = await createActiveUser(ctx, 'refresh');
    const first = (await login(ctx, email)).body.data.tokens;

    const res = await ctx
      .http()
      .post(api('/auth/refresh'))
      .send({ refreshToken: first.refreshToken })
      .expect(200);
    const second = res.body.data.tokens;
    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect(second.accessToken).not.toBe(first.accessToken);
    await ctx.http().get(api('/auth/me')).set(bearer(second.accessToken)).expect(200);
  });

  it('detects reuse of a rotated token and revokes the whole session family', async () => {
    const { email } = await createActiveUser(ctx, 'reuse');
    const first = (await login(ctx, email)).body.data.tokens;
    const second = (
      await ctx
        .http()
        .post(api('/auth/refresh'))
        .send({ refreshToken: first.refreshToken })
        .expect(200)
    ).body.data.tokens;

    // An attacker (or a replaying client) presents the already-used token:
    const replay = await ctx
      .http()
      .post(api('/auth/refresh'))
      .send({ refreshToken: first.refreshToken })
      .expect(401);
    expect(replay.body.error.code).toBe('REFRESH_TOKEN_INVALID');

    // ... which kills the legitimate descendants too.
    await ctx
      .http()
      .post(api('/auth/refresh'))
      .send({ refreshToken: second.refreshToken })
      .expect(401);
    await ctx.http().get(api('/auth/me')).set(bearer(second.accessToken)).expect(401);
    expect(
      await ctx.prisma.auditLog.count({
        where: { action: 'auth.refresh_reuse_detected', actor: { email } },
      }),
    ).toBe(1);
  });

  it('lets exactly one of two concurrent refreshes with the same token succeed', async () => {
    const { email } = await createActiveUser(ctx, 'race');
    const { refreshToken } = (await login(ctx, email)).body.data.tokens;
    const results = await Promise.all([
      ctx.http().post(api('/auth/refresh')).send({ refreshToken }),
      ctx.http().post(api('/auth/refresh')).send({ refreshToken }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
  });

  it('rejects unknown and expired refresh tokens', async () => {
    await ctx
      .http()
      .post(api('/auth/refresh'))
      .send({ refreshToken: 'y'.repeat(43) })
      .expect(401);

    const { email } = await createActiveUser(ctx, 'expiry');
    const { refreshToken } = (await login(ctx, email)).body.data.tokens;
    await ctx.prisma.refreshToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
      where: { user: { email } },
    });
    const res = await ctx.http().post(api('/auth/refresh')).send({ refreshToken }).expect(401);
    expect(res.body.error.code).toBe('REFRESH_TOKEN_INVALID');
  });

  it('keeps separate devices independent', async () => {
    const { email } = await createActiveUser(ctx, 'devices');
    const a = (await login(ctx, email)).body.data.tokens;
    const b = (await login(ctx, email)).body.data.tokens;
    await ctx.http().post(api('/auth/logout')).send({ refreshToken: a.refreshToken }).expect(200);
    await ctx.http().get(api('/auth/me')).set(bearer(a.accessToken)).expect(401);
    await ctx.http().get(api('/auth/me')).set(bearer(b.accessToken)).expect(200);
  });
});

describe('logout', () => {
  it('revokes the session: refresh and the access token both stop working; logout is idempotent', async () => {
    const { email } = await createActiveUser(ctx, 'logout');
    const { tokens } = (await login(ctx, email)).body.data;

    await ctx.http().get(api('/auth/me')).set(bearer(tokens.accessToken)).expect(200);
    const out = await ctx
      .http()
      .post(api('/auth/logout'))
      .send({ refreshToken: tokens.refreshToken })
      .expect(200);
    expect(out.body.data.message).toBe('Signed out');

    await ctx.http().get(api('/auth/me')).set(bearer(tokens.accessToken)).expect(401);
    await ctx
      .http()
      .post(api('/auth/refresh'))
      .send({ refreshToken: tokens.refreshToken })
      .expect(401);
    await ctx
      .http()
      .post(api('/auth/logout'))
      .send({ refreshToken: tokens.refreshToken })
      .expect(200);
    await ctx
      .http()
      .post(api('/auth/logout'))
      .send({ refreshToken: 'z'.repeat(43) })
      .expect(200);

    const row = await ctx.prisma.refreshToken.findFirstOrThrow({ where: { user: { email } } });
    expect(row.revokedReason).toBe('logout');
  });
});

describe('account status', () => {
  it('suspended accounts are cut off immediately and cannot sign in or refresh', async () => {
    const { email } = await createActiveUser(ctx, 'susp');
    const { tokens } = (await login(ctx, email)).body.data;
    await ctx.http().get(api('/auth/me')).set(bearer(tokens.accessToken)).expect(200);

    await ctx.prisma.user.update({ where: { email }, data: { status: 'SUSPENDED' } });

    const me = await ctx.http().get(api('/auth/me')).set(bearer(tokens.accessToken)).expect(403);
    expect(me.body.error.code).toBe('ACCOUNT_SUSPENDED');

    const attempt = await login(ctx, email);
    expect(attempt.status).toBe(403);
    expect(attempt.body.error.code).toBe('ACCOUNT_SUSPENDED');

    const refresh = await ctx
      .http()
      .post(api('/auth/refresh'))
      .send({ refreshToken: tokens.refreshToken })
      .expect(403);
    expect(refresh.body.error.code).toBe('ACCOUNT_SUSPENDED');
    // ... and the session is now dead even if the account is later reinstated.
    await ctx.prisma.user.update({ where: { email }, data: { status: 'ACTIVE' } });
    await ctx
      .http()
      .post(api('/auth/refresh'))
      .send({ refreshToken: tokens.refreshToken })
      .expect(401);
  });

  it('disabled accounts cannot sign in; wrong passwords still get the generic 401', async () => {
    const { email } = await createActiveUser(ctx, 'disabled');
    await ctx.prisma.user.update({ where: { email }, data: { status: 'DISABLED' } });
    const ok = await login(ctx, email);
    expect(ok.status).toBe(403);
    expect(ok.body.error.code).toBe('ACCOUNT_DISABLED');
    expect((await login(ctx, email, 'wrong-password-1')).body.error.code).toBe(
      'INVALID_CREDENTIALS',
    );
  });

  it('accounts without a password (e.g. seed users) cannot sign in', async () => {
    const email = ctx.email('nopw');
    await ctx.prisma.user.create({ data: { email, fullName: 'No Password', status: 'ACTIVE' } });
    expect((await login(ctx, email)).status).toBe(401);
  });
});

describe('password reset', () => {
  it('answers identically for unknown addresses and sends mail only for real ones', async () => {
    const { email } = await createActiveUser(ctx, 'forgot');
    const ghost = ctx.email('ghost');
    const a = await ctx.http().post(api('/auth/forgot-password')).send({ email }).expect(202);
    const b = await ctx
      .http()
      .post(api('/auth/forgot-password'))
      .send({ email: ghost })
      .expect(202);
    expect(a.body).toEqual(b.body);
    expect(ctx.mail.to(email)).toHaveLength(2); // verification + reset
    expect(ctx.mail.to(ghost)).toHaveLength(0);
  });

  it('resets the password, revokes every session and burns the token', async () => {
    const { email } = await createActiveUser(ctx, 'reset');
    const { tokens } = (await login(ctx, email)).body.data;
    await ctx.http().post(api('/auth/forgot-password')).send({ email }).expect(202);
    const token = ctx.mail.latestToken(email);

    const weak = await ctx
      .http()
      .post(api('/auth/reset-password'))
      .send({ token, password: 'weak' })
      .expect(400);
    expect(weak.body.error.code).toBe('VALIDATION_FAILED');

    const newPassword = 'brand-new-passphrase-42';
    await ctx
      .http()
      .post(api('/auth/reset-password'))
      .send({ token, password: newPassword })
      .expect(200);

    expect((await login(ctx, email, TEST_PASSWORD)).status).toBe(401); // old password dead
    expect((await login(ctx, email, newPassword)).status).toBe(200);
    await ctx
      .http()
      .post(api('/auth/refresh'))
      .send({ refreshToken: tokens.refreshToken })
      .expect(401); // old session dead
    await ctx.http().get(api('/auth/me')).set(bearer(tokens.accessToken)).expect(401);

    const reuse = await ctx
      .http()
      .post(api('/auth/reset-password'))
      .send({ token, password: 'another-passphrase-7' })
      .expect(400);
    expect(reuse.body.error.code).toBe('RESET_TOKEN_INVALID');
    expect(
      (await ctx.prisma.user.findUniqueOrThrow({ where: { email } })).passwordChangedAt,
    ).not.toBeNull();
  });

  it('rejects expired reset tokens', async () => {
    const { email } = await createActiveUser(ctx, 'reset-exp');
    await ctx.http().post(api('/auth/forgot-password')).send({ email }).expect(202);
    await ctx.prisma.passwordResetToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
      where: { user: { email } },
    });
    await ctx
      .http()
      .post(api('/auth/reset-password'))
      .send({ token: ctx.mail.latestToken(email), password: 'valid-passphrase-123' })
      .expect(400);
  });
});

describe('authorization uses server-side roles', () => {
  it('denies a user without the permission and allows one whose ADMIN role is assigned in the database', async () => {
    const { email } = await createActiveUser(ctx, 'rbac');
    const { tokens } = (await login(ctx, email)).body.data;

    const denied = await ctx
      .http()
      .get(api('/rbac-probe'))
      .set(bearer(tokens.accessToken))
      .expect(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');
    await ctx.http().get(api('/rbac-probe')).expect(401);

    const admin = await ctx.prisma.role.findUnique({ where: { key: 'ADMIN' } });
    if (!admin) return expect.fail('ADMIN role missing - run `pnpm db:seed:reference`');
    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { email } });
    await ctx.prisma.userRole.create({ data: { userId: user.id, roleId: admin.id } });

    // Same access token, no re-login: roles are read from the database on every request.
    await ctx.http().get(api('/rbac-probe')).set(bearer(tokens.accessToken)).expect(200);
    const me = await ctx.http().get(api('/auth/me')).set(bearer(tokens.accessToken)).expect(200);
    expect(me.body.data.roles).toEqual(['ADMIN', 'BUYER']);
    expect(me.body.data.permissions).toContain('business:verify');
  });
});

describe('route protection defaults', () => {
  it('keeps /health public and everything else closed', async () => {
    await ctx.http().get(api('/health')).expect(200);
    await ctx.http().get(api('/rbac-probe')).expect(401);
  });
});
