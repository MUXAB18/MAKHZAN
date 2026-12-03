import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createActiveUser, createTestApp, login, type TestContext } from '../../test/test-app.js';

let ctx: TestContext;
const api = (path: string) => `/api/v1${path}`;
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  ctx = await createTestApp();
});
afterAll(async () => {
  await ctx.cleanup();
});

async function tokenFor(label: string, role: string | null, client: 'WEB' | 'ADMIN' | 'MOBILE') {
  const { email } = await createActiveUser(ctx, label, role);
  const res = await login(ctx, email, undefined, client);
  return { email, res, token: res.body.data?.tokens?.accessToken as string };
}

describe('client access rules', () => {
  it('lets customers use WEB and MOBILE but not ADMIN', async () => {
    const { email } = await createActiveUser(ctx, 'buyer', 'BUYER');
    expect((await login(ctx, email, undefined, 'WEB')).status).toBe(200);
    expect((await login(ctx, email, undefined, 'MOBILE')).status).toBe(200);
    const admin = await login(ctx, email, undefined, 'ADMIN');
    expect(admin.status).toBe(403);
    expect(admin.body.error.code).toBe('CLIENT_NOT_ALLOWED');
  });

  it('lets staff use ADMIN only', async () => {
    const { email } = await createActiveUser(ctx, 'staff', 'ADMIN');
    expect((await login(ctx, email, undefined, 'ADMIN')).status).toBe(200);
    expect((await login(ctx, email, undefined, 'WEB')).body.error.code).toBe('CLIENT_NOT_ALLOWED');
    expect((await login(ctx, email, undefined, 'MOBILE')).status).toBe(403);
  });

  it('lets role-less (new) accounts use customer clients but never ADMIN; rejects unknown client types', async () => {
    const { email } = await createActiveUser(ctx, 'none', null);
    expect((await login(ctx, email, undefined, 'WEB')).status).toBe(200);
    expect((await login(ctx, email, undefined, 'MOBILE')).status).toBe(200);
    expect((await login(ctx, email, undefined, 'ADMIN')).body.error.code).toBe(
      'CLIENT_NOT_ALLOWED',
    );
    const bad = await ctx
      .http()
      .post(api('/auth/login'))
      .send({ email, password: 'x', clientType: 'TV' })
      .expect(400);
    expect(bad.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('ends a session on refresh when the account loses the right to its client', async () => {
    const { email, res } = await tokenFor('revoked', 'BUYER', 'WEB');
    const refreshToken = res.body.data.tokens.refreshToken as string;
    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { email } });
    // The account becomes staff: it may no longer hold a WEB session.
    const staff = await ctx.prisma.role.findUniqueOrThrow({ where: { key: 'SUPPORT' } });
    await ctx.prisma.userRole.deleteMany({ where: { userId: user.id } });
    await ctx.prisma.userRole.create({ data: { userId: user.id, roleId: staff.id } });
    const refreshed = await ctx.http().post(api('/auth/refresh')).send({ refreshToken });
    expect(refreshed.status).toBe(403);
    expect(refreshed.body.error.code).toBe('CLIENT_NOT_ALLOWED');
    // The family is revoked, so the same token is dead afterwards.
    expect((await ctx.http().post(api('/auth/refresh')).send({ refreshToken })).status).toBe(401);
  });
});

describe('admin endpoints', () => {
  it('require authentication and staff permissions', async () => {
    await ctx.http().get(api('/admin/overview')).expect(401);
    const buyer = await tokenFor('b', 'BUYER', 'WEB');
    for (const path of [
      '/admin/overview',
      '/admin/users',
      '/admin/businesses',
      '/admin/documents',
      '/admin/audit-logs',
    ]) {
      await ctx.http().get(api(path)).set(bearer(buyer.token)).expect(403);
    }
  });

  it('give an administrator every record with counts and pagination', async () => {
    const admin = await tokenFor('admin', 'ADMIN', 'ADMIN');
    const overview = await ctx
      .http()
      .get(api('/admin/overview'))
      .set(bearer(admin.token))
      .expect(200);
    const data = overview.body.data;
    expect(data.users.total).toBeGreaterThanOrEqual(1);
    expect(Object.keys(data.users.byStatus).sort()).toEqual([
      'ACTIVE',
      'DISABLED',
      'PENDING_VERIFICATION',
      'SUSPENDED',
    ]);
    expect(data.signups).toHaveLength(7);
    expect(JSON.stringify(data)).not.toMatch(/passwordHash|argon2/);

    const users = await ctx
      .http()
      .get(api('/admin/users'))
      .query({ search: admin.email, pageSize: 5 })
      .set(bearer(admin.token))
      .expect(200);
    expect(users.body.data.map((u: { email: string }) => u.email)).toEqual([admin.email]);
    expect(users.body.data[0].roles).toEqual(['ADMIN']);
    expect(users.body.meta).toMatchObject({ page: 1, pageSize: 5, totalItems: 1 });

    await ctx.http().get(api('/admin/businesses')).set(bearer(admin.token)).expect(200);
    await ctx
      .http()
      .get(api('/admin/documents'))
      .query({ status: 'PENDING' })
      .set(bearer(admin.token))
      .expect(200);
    const audit = await ctx
      .http()
      .get(api('/admin/audit-logs'))
      .set(bearer(admin.token))
      .expect(200);
    expect(audit.body.data.length).toBeGreaterThan(0);
  });

  it('rejects an unknown sort column or status', async () => {
    const admin = await tokenFor('admin2', 'ADMIN', 'ADMIN');
    await ctx
      .http()
      .get(api('/admin/users'))
      .query({ sortBy: 'passwordHash' })
      .set(bearer(admin.token))
      .expect(400);
    await ctx
      .http()
      .get(api('/admin/users'))
      .query({ status: 'NOPE' })
      .set(bearer(admin.token))
      .expect(400);
  });

  it('gives support read access but not the audit log', async () => {
    const support = await tokenFor('support', 'SUPPORT', 'ADMIN');
    await ctx.http().get(api('/admin/overview')).set(bearer(support.token)).expect(200);
    await ctx.http().get(api('/admin/audit-logs')).set(bearer(support.token)).expect(403);
  });
});

describe('GET /me/dashboard', () => {
  it("returns only the caller's own businesses and documents", async () => {
    const mine = await tokenFor('mine', 'BUYER', 'WEB');
    const other = await tokenFor('other', 'BUYER', 'WEB');
    const roleId = async () =>
      (await ctx.prisma.user.findUniqueOrThrow({ where: { email: mine.email } })).id;
    const myId = await roleId();
    const otherId = (await ctx.prisma.user.findUniqueOrThrow({ where: { email: other.email } })).id;

    const mk = async (userId: string, name: string) => {
      const b = await ctx.prisma.business.create({
        data: {
          legalName: name,
          type: 'BUYER',
          country: 'AE',
          members: { create: { userId, role: 'OWNER' } },
          buyerProfile: { create: {} },
        },
      });
      await ctx.prisma.businessDocument.create({
        data: {
          businessId: b.id,
          type: 'TAX_CERTIFICATE',
          storageKey: `test/${b.id}`,
          fileName: `${name}.pdf`,
          mimeType: 'application/pdf',
          sizeBytes: 10,
          uploadedById: userId,
        },
      });
      return b.id;
    };
    const ids = [await mk(myId, `${mine.email}-co`), await mk(otherId, `${other.email}-co`)];

    try {
      const res = await ctx.http().get(api('/me/dashboard')).set(bearer(mine.token)).expect(200);
      expect(res.body.data.businesses).toHaveLength(1);
      expect(res.body.data.businesses[0]).toMatchObject({ kinds: ['BUYER'], memberRole: 'OWNER' });
      expect(res.body.data.documents.total).toBe(1);
      expect(res.body.data.recentDocuments).toHaveLength(1);
      expect(res.body.data.recentDocuments[0].fileName).toBe(`${mine.email}-co.pdf`);
    } finally {
      await ctx.prisma.businessDocument.deleteMany({ where: { businessId: { in: ids } } });
      await ctx.prisma.business.deleteMany({ where: { id: { in: ids } } });
    }
  });
});
