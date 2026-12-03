import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addMember,
  api,
  auditActions,
  businessPayload,
  createBusiness,
  newAdmin,
  newCustomer,
  newSupport,
} from '../../test/business-helpers.js';
import { createTestApp, type TestContext } from '../../test/test-app.js';

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestApp();
});
afterAll(async () => {
  await ctx.cleanup();
});

describe('POST /businesses', () => {
  it('creates a buyer business: owner membership, BUYER role, audit entry, no private fields', async () => {
    const user = await newCustomer(ctx, 'buyer');
    const { id, res } = await createBusiness(ctx, user, {
      businessType: 'BUYER',
      displayName: 'Gulf Foods',
    });

    expect(res.body.data).toMatchObject({
      legalName: expect.any(String),
      displayName: 'Gulf Foods',
      businessType: 'BUYER',
      verificationStatus: 'NOT_SUBMITTED',
      myRole: 'OWNER',
      myMembershipStatus: 'ACTIVE',
      hasBuyerProfile: false,
    });
    expect(res.body.data.myPermissions).toContain('member:manage');
    expect(Object.keys(res.body.data)).not.toEqual(
      expect.arrayContaining(['deletedAt', 'reviewedById', 'tradeName']),
    );

    const me = await ctx.http().get(api('/auth/me')).set(user.auth).expect(200);
    expect(me.body.data.roles).toEqual(['BUYER']);
    expect(await auditActions(ctx, id)).toEqual(['business.created']);
    const member = await ctx.prisma.businessMember.findFirstOrThrow({
      where: { businessId: id, userId: user.id },
    });
    expect(member).toMatchObject({ role: 'OWNER', status: 'ACTIVE' });
    expect(member.joinedAt).not.toBeNull();
  });

  it('creates a supplier business and grants the SUPPLIER role (BOTH grants both)', async () => {
    const supplier = await newCustomer(ctx, 'supplier');
    await createBusiness(ctx, supplier, { businessType: 'SUPPLIER', country: 'PK' });
    expect((await ctx.http().get(api('/auth/me')).set(supplier.auth)).body.data.roles).toEqual([
      'SUPPLIER',
    ]);

    const both = await newCustomer(ctx, 'both');
    await createBusiness(ctx, both, { businessType: 'BOTH', country: 'PK' });
    expect((await ctx.http().get(api('/auth/me')).set(both.auth)).body.data.roles).toEqual([
      'BUYER',
      'SUPPLIER',
    ]);
  });

  it('ignores client-supplied status, role and ids (mass assignment)', async () => {
    const user = await newCustomer(ctx, 'mass');
    const { id, res } = await createBusiness(ctx, user, {
      status: 'VERIFIED',
      verificationStatus: 'VERIFIED',
      id: '11111111-1111-4111-8111-111111111111',
      deletedAt: '2020-01-01',
      roles: ['ADMIN'],
    });
    expect(res.body.data.verificationStatus).toBe('NOT_SUBMITTED');
    expect(id).not.toBe('11111111-1111-4111-8111-111111111111');
    expect((await ctx.http().get(api('/auth/me')).set(user.auth)).body.data.roles).toEqual([
      'BUYER',
    ]);
  });

  it('rejects invalid input with VALIDATION_FAILED and requires authentication', async () => {
    const user = await newCustomer(ctx, 'invalid');
    const bad = [
      businessPayload(ctx, { legalName: '' }),
      businessPayload(ctx, { country: 'UAE' }),
      businessPayload(ctx, { businessType: 'ADMIN' }),
      businessPayload(ctx, { website: 'javascript:alert(1)' }),
      businessPayload(ctx, { email: 'not-an-email' }),
      businessPayload(ctx, { phone: '0300 123' }),
      { country: 'AE' },
    ];
    for (const body of bad) {
      const res = await ctx
        .http()
        .post(api('/businesses'))
        .set(user.auth)
        .send(body as object)
        .expect(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    }
    await ctx.http().post(api('/businesses')).send(businessPayload(ctx)).expect(401);
    expect(await ctx.prisma.businessMember.count({ where: { userId: user.id } })).toBe(0);
  });

  it('rejects duplicates: same name (any case) or registration number in the same country', async () => {
    const a = await newCustomer(ctx, 'dupA');
    const b = await newCustomer(ctx, 'dupB');
    const first = businessPayload(ctx, { legalName: `${ctx.email('x')} Dup Co` });
    await ctx.http().post(api('/businesses')).set(a.auth).send(first).expect(201);

    const sameName = {
      ...first,
      legalName: String(first.legalName).toUpperCase(),
      registrationNumber: 'OTHER-1',
    };
    const dupName = await ctx
      .http()
      .post(api('/businesses'))
      .set(b.auth)
      .send(sameName)
      .expect(409);
    expect(dupName.body.error.code).toBe('ALREADY_EXISTS');

    const sameReg = { ...first, legalName: `${first.legalName} Different` };
    await ctx.http().post(api('/businesses')).set(b.auth).send(sameReg).expect(409);

    // The same name in another country is a different company.
    await ctx
      .http()
      .post(api('/businesses'))
      .set(b.auth)
      .send({ ...first, country: 'SA', registrationNumber: 'SA-1' })
      .expect(201);
    // A failed creation leaves nothing behind (single transaction).
    expect(await ctx.prisma.businessMember.count({ where: { userId: b.id } })).toBe(1);
  });
});

describe('GET /businesses', () => {
  it('lists only the caller’s businesses, with pagination and filters', async () => {
    const a = await newCustomer(ctx, 'listA');
    const b = await newCustomer(ctx, 'listB');
    for (let i = 0; i < 3; i++)
      await createBusiness(ctx, a, { businessType: i === 0 ? 'SUPPLIER' : 'BUYER' });
    await createBusiness(ctx, b);

    const page = await ctx
      .http()
      .get(api('/businesses'))
      .query({ pageSize: 2 })
      .set(a.auth)
      .expect(200);
    expect(page.body.data).toHaveLength(2);
    expect(page.body.meta).toMatchObject({ page: 1, pageSize: 2, totalItems: 3, totalPages: 2 });

    const suppliers = await ctx
      .http()
      .get(api('/businesses'))
      .query({ businessType: 'SUPPLIER' })
      .set(a.auth);
    expect(suppliers.body.meta.totalItems).toBe(1);
    const bList = await ctx.http().get(api('/businesses')).set(b.auth);
    expect(bList.body.meta.totalItems).toBe(1);

    await ctx.http().get(api('/businesses')).query({ sortBy: 'taxNumber' }).set(a.auth).expect(400);
    await ctx.http().get(api('/businesses')).expect(401);
  });
});

describe('GET /businesses/:id (cross-business access)', () => {
  it('lets members read, hides the business from non-members (404, not 403), validates ids', async () => {
    const owner = await newCustomer(ctx, 'ownerGet');
    const stranger = await newCustomer(ctx, 'strangerGet');
    const { id } = await createBusiness(ctx, owner);

    await ctx
      .http()
      .get(api(`/businesses/${id}`))
      .set(owner.auth)
      .expect(200);
    const hidden = await ctx
      .http()
      .get(api(`/businesses/${id}`))
      .set(stranger.auth)
      .expect(404);
    const missing = await ctx
      .http()
      .get(api('/businesses/0197d0b8-0000-7000-8000-000000000000'))
      .set(stranger.auth)
      .expect(404);
    expect(hidden.body.error).toMatchObject({
      code: missing.body.error.code,
      message: missing.body.error.message,
    });
    await ctx.http().get(api('/businesses/not-a-uuid')).set(owner.auth).expect(400);
  });

  it('gives platform staff read-only access', async () => {
    const owner = await newCustomer(ctx, 'ownerStaff');
    const support = await newSupport(ctx);
    const { id } = await createBusiness(ctx, owner);
    const res = await ctx
      .http()
      .get(api(`/businesses/${id}`))
      .set(support.auth)
      .expect(200);
    expect(res.body.data.myPermissions).toEqual([]);
    await ctx
      .http()
      .patch(api(`/businesses/${id}`))
      .set(support.auth)
      .send({ city: 'X' })
      .expect(404);
  });
});

describe('PATCH /businesses/:id', () => {
  it('lets owners update permitted fields, clear optional ones, and audits the change', async () => {
    const owner = await newCustomer(ctx, 'ownerPatch');
    const { id } = await createBusiness(ctx, owner, { website: 'https://old.example.test' });

    const res = await ctx
      .http()
      .patch(api(`/businesses/${id}`))
      .set(owner.auth)
      .send({
        city: 'Abu Dhabi',
        phone: '+971501234567',
        website: null,
        status: 'VERIFIED',
        businessType: 'SUPPLIER',
      })
      .expect(200);
    expect(res.body.data).toMatchObject({
      city: 'Abu Dhabi',
      phone: '+971501234567',
      website: null,
    });
    // Fields outside the allow-list are not applied.
    expect(res.body.data).toMatchObject({
      verificationStatus: 'NOT_SUBMITTED',
      businessType: 'BUYER',
    });
    expect(await auditActions(ctx, id)).toContain('business.updated');

    await ctx
      .http()
      .patch(api(`/businesses/${id}`))
      .set(owner.auth)
      .send({})
      .expect(400);
    await ctx
      .http()
      .patch(api(`/businesses/${id}`))
      .set(owner.auth)
      .send({ phone: '123' })
      .expect(400);
  });

  it('forbids plain members and hides the business from outsiders', async () => {
    const owner = await newCustomer(ctx, 'ownerP2');
    const member = await newCustomer(ctx, 'memberP2');
    const outsider = await newCustomer(ctx, 'outsiderP2');
    const { id } = await createBusiness(ctx, owner);
    await addMember(ctx, owner, id, member, 'MEMBER');

    const denied = await ctx
      .http()
      .patch(api(`/businesses/${id}`))
      .set(member.auth)
      .send({ city: 'Hack' })
      .expect(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');
    await ctx
      .http()
      .patch(api(`/businesses/${id}`))
      .set(outsider.auth)
      .send({ city: 'Hack' })
      .expect(404);
    expect((await ctx.prisma.business.findUniqueOrThrow({ where: { id } })).city).toBe('Dubai');
  });

  it('locks legal identity fields once the business was submitted for review', async () => {
    const owner = await newCustomer(ctx, 'ownerLock');
    const admin = await newAdmin(ctx, 'adminLock');
    const { id } = await createBusiness(ctx, owner);
    await ctx.prisma.business.update({ where: { id }, data: { status: 'PENDING_REVIEW' } });

    const locked = await ctx
      .http()
      .patch(api(`/businesses/${id}`))
      .set(owner.auth)
      .send({ legalName: 'Renamed Ltd' })
      .expect(409);
    expect(locked.body.error.code).toBe('CONFLICT');
    await ctx
      .http()
      .patch(api(`/businesses/${id}`))
      .set(owner.auth)
      .send({ city: 'Sharjah' })
      .expect(200);
    expect(admin.id).toBeDefined();
  });
});
