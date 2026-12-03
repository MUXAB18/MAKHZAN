import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addMember,
  api,
  auditActions,
  createBusiness,
  newCustomer,
} from '../../test/business-helpers.js';
import { createTestApp, type TestContext } from '../../test/test-app.js';

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestApp();
});
afterAll(async () => {
  await ctx.cleanup();
});

describe('buyer profile', () => {
  it('creates, reads and updates a profile (with business contact details)', async () => {
    const buyer = await newCustomer(ctx, 'pbuyer');
    const { id } = await createBusiness(ctx, buyer, { businessType: 'BUYER' });

    await ctx.http().get(api('/buyers/profile')).set(buyer.auth).expect(404); // none yet

    const created = await ctx
      .http()
      .post(api('/buyers/profile'))
      .set(buyer.auth)
      .send({
        businessId: id,
        preferredCommodities: ['Basmati rice', 'Basmati rice', 'Citrus'],
        destinationCountries: ['ae', 'SA', 'AE'],
        monthlyPurchaseVolume: '150.50',
        purchaseRequirements: 'FCL, SGS inspection',
      })
      .expect(201);
    expect(created.body.data.profile).toMatchObject({
      businessId: id,
      preferredCommodities: ['Basmati rice', 'Citrus'], // de-duplicated
      destinationCountries: ['AE', 'SA'], // normalised + de-duplicated
      monthlyPurchaseVolume: '150.5',
      purchaseRequirements: 'FCL, SGS inspection',
    });
    expect(created.body.data.business).toMatchObject({ id, hasBuyerProfile: true });
    await ctx
      .http()
      .post(api('/buyers/profile'))
      .set(buyer.auth)
      .send({ businessId: id })
      .expect(409);

    // GET works without businessId because the caller has exactly one buyer business.
    const read = await ctx.http().get(api('/buyers/profile')).set(buyer.auth).expect(200);
    expect(read.body.data.profile.businessId).toBe(id);

    const updated = await ctx
      .http()
      .patch(api('/buyers/profile'))
      .set(buyer.auth)
      .send({
        destinationCountries: ['QA'],
        purchaseRequirements: null,
        business: { phone: '+97444123456', city: 'Doha' },
      })
      .expect(200);
    expect(updated.body.data.profile).toMatchObject({
      destinationCountries: ['QA'],
      purchaseRequirements: null,
    });
    expect(updated.body.data.business).toMatchObject({ city: 'Doha', phone: '+97444123456' });
    expect(await auditActions(ctx, id)).toEqual(
      expect.arrayContaining([
        'buyer_profile.created',
        'buyer_profile.updated',
        'business.updated',
      ]),
    );
  });

  it('validates input', async () => {
    const buyer = await newCustomer(ctx, 'vbuyer');
    const { id } = await createBusiness(ctx, buyer);
    const bad = [
      { businessId: id, destinationCountries: ['UAE'] },
      { businessId: id, monthlyPurchaseVolume: '-5' },
      { businessId: id, monthlyPurchaseVolume: '12.345' },
      { businessId: id, preferredCommodities: Array(31).fill('x') },
      { businessId: 'not-a-uuid' },
      {},
    ];
    for (const body of bad) {
      await ctx.http().post(api('/buyers/profile')).set(buyer.auth).send(body).expect(400);
    }
    await ctx.http().patch(api('/buyers/profile')).set(buyer.auth).send({}).expect(400);
  });

  it('enforces buyer/supplier role restrictions', async () => {
    const buyer = await newCustomer(ctx, 'rbuyer');
    const supplier = await newCustomer(ctx, 'rsupplier');
    const { id: buyerBiz } = await createBusiness(ctx, buyer, { businessType: 'BUYER' });
    const { id: supplierBiz } = await createBusiness(ctx, supplier, {
      businessType: 'SUPPLIER',
      country: 'PK',
    });

    // Each side only reaches its own endpoints.
    for (const [method, path] of [
      ['post', '/suppliers/profile'],
      ['get', '/suppliers/profile'],
      ['patch', '/suppliers/profile'],
    ] as const) {
      const agent = ctx.http();
      const res = await agent[method](api(path))
        .set(buyer.auth)
        .send({ businessId: buyerBiz, certifications: ['x'] });
      expect(res.status, `buyer -> ${method} ${path}`).toBe(403);
    }
    for (const [method, path] of [
      ['post', '/buyers/profile'],
      ['get', '/buyers/profile'],
      ['patch', '/buyers/profile'],
    ] as const) {
      const agent = ctx.http();
      const res = await agent[method](api(path))
        .set(supplier.auth)
        .send({ businessId: supplierBiz, purchaseRequirements: 'x' });
      expect(res.status, `supplier -> ${method} ${path}`).toBe(403);
    }
    // A user without any business role is refused too.
    const nobody = await newCustomer(ctx, 'rnobody');
    await ctx.http().get(api('/buyers/profile')).set(nobody.auth).expect(403);
    await ctx.http().get(api('/buyers/profile')).expect(401);
  });

  it('blocks other businesses, plain members and mismatched business types (IDOR)', async () => {
    const owner = await newCustomer(ctx, 'iowner');
    const member = await newCustomer(ctx, 'imember');
    const attacker = await newCustomer(ctx, 'iattacker');
    const { id } = await createBusiness(ctx, owner, { businessType: 'BUYER' });
    await createBusiness(ctx, attacker, { businessType: 'BUYER' });
    await addMember(ctx, owner, id, member, 'MEMBER');
    await ctx
      .http()
      .post(api('/buyers/profile'))
      .set(owner.auth)
      .send({ businessId: id, preferredCommodities: ['Rice'] })
      .expect(201);

    // The attacker names the victim's business explicitly: indistinguishable from a missing one.
    await ctx
      .http()
      .get(api('/buyers/profile'))
      .query({ businessId: id })
      .set(attacker.auth)
      .expect(404);
    await ctx
      .http()
      .patch(api('/buyers/profile'))
      .set(attacker.auth)
      .send({ businessId: id, preferredCommodities: ['Hacked'] })
      .expect(404);
    await ctx
      .http()
      .post(api('/buyers/profile'))
      .set(attacker.auth)
      .send({ businessId: id })
      .expect(404);

    // A plain member may read but not change; a supplier-type business is not a buyer business.
    await ctx.http().get(api('/buyers/profile')).set(member.auth).expect(200);
    await ctx
      .http()
      .patch(api('/buyers/profile'))
      .set(member.auth)
      .send({ preferredCommodities: ['X'] })
      .expect(403);
    const profile = await ctx.prisma.buyerProfile.findUniqueOrThrow({ where: { businessId: id } });
    expect(profile.preferredCommodities).toEqual(['Rice']);
  });

  it('asks for businessId when the caller has several buyer businesses', async () => {
    const buyer = await newCustomer(ctx, 'mbuyer');
    await createBusiness(ctx, buyer, { businessType: 'BUYER' });
    await createBusiness(ctx, buyer, { businessType: 'BOTH', country: 'SA' });
    const res = await ctx.http().get(api('/buyers/profile')).set(buyer.auth).expect(400);
    expect(res.body.error.message).toMatch(/businessId/);
  });
});

describe('supplier profile', () => {
  it('creates, reads and updates a profile', async () => {
    const supplier = await newCustomer(ctx, 'psupplier');
    const { id } = await createBusiness(ctx, supplier, { businessType: 'SUPPLIER', country: 'PK' });

    const created = await ctx
      .http()
      .post(api('/suppliers/profile'))
      .set(supplier.auth)
      .send({
        businessId: id,
        exportExperienceYears: 8,
        availableCommodities: ['Mango', 'Kinnow'],
        monthlySupplyCapacity: '900',
        operatingMarkets: ['AE', 'sa'],
        certifications: ['GlobalG.A.P.', 'ISO 22000'],
      })
      .expect(201);
    expect(created.body.data.profile).toMatchObject({
      exportExperienceYears: 8,
      availableCommodities: ['Mango', 'Kinnow'],
      monthlySupplyCapacity: '900',
      operatingMarkets: ['AE', 'SA'],
      certifications: ['GlobalG.A.P.', 'ISO 22000'],
    });
    await ctx
      .http()
      .post(api('/suppliers/profile'))
      .set(supplier.auth)
      .send({ businessId: id })
      .expect(409);

    const updated = await ctx
      .http()
      .patch(api('/suppliers/profile'))
      .set(supplier.auth)
      .send({
        exportExperienceYears: 9,
        certifications: [],
        business: { website: 'https://supplier.example.test' },
      })
      .expect(200);
    expect(updated.body.data.profile).toMatchObject({
      exportExperienceYears: 9,
      certifications: [],
    });
    expect(updated.body.data.business.website).toBe('https://supplier.example.test');
    expect(
      (await ctx.http().get(api('/suppliers/profile')).set(supplier.auth).expect(200)).body.data
        .profile.exportExperienceYears,
    ).toBe(9);

    for (const body of [
      { exportExperienceYears: -1 },
      { exportExperienceYears: 1.5 },
      { operatingMarkets: ['XYZ'] },
      { monthlySupplyCapacity: 'lots' },
    ]) {
      await ctx.http().patch(api('/suppliers/profile')).set(supplier.auth).send(body).expect(400);
    }
  });

  it('gives a BOTH business access to both profile types', async () => {
    const user = await newCustomer(ctx, 'both');
    const { id } = await createBusiness(ctx, user, { businessType: 'BOTH', country: 'PK' });
    await ctx
      .http()
      .post(api('/buyers/profile'))
      .set(user.auth)
      .send({ businessId: id })
      .expect(201);
    await ctx
      .http()
      .post(api('/suppliers/profile'))
      .set(user.auth)
      .send({ businessId: id })
      .expect(201);
    const detail = await ctx
      .http()
      .get(api(`/businesses/${id}`))
      .set(user.auth);
    expect(detail.body.data).toMatchObject({ hasBuyerProfile: true, hasSupplierProfile: true });
  });
});
