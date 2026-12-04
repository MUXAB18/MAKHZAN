import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, createBusiness, type TestUser } from '../../test/business-helpers.js';
import {
  TEST_PASSWORD,
  createActiveUser,
  createTestApp,
  login,
  type TestContext,
} from '../../test/test-app.js';

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestApp();
});
afterAll(async () => {
  await ctx.cleanup();
});

async function actor(label: string, role: 'BUYER' | 'SUPPLIER'): Promise<TestUser> {
  const { email } = await createActiveUser(ctx, label, role);
  const res = await login(ctx, email, TEST_PASSWORD, 'WEB');
  const token = res.body.data.tokens.accessToken as string;
  return { email, id: res.body.data.user.id, token, auth: { Authorization: `Bearer ${token}` } };
}

/** A user with a business of their side that an administrator has already verified. */
async function trader(label: string, side: 'BUYER' | 'SUPPLIER', verified = true) {
  const user = await actor(label, side);
  const { id } = await createBusiness(ctx, user, { businessType: side });
  if (verified) await ctx.prisma.business.update({ where: { id }, data: { status: 'VERIFIED' } });
  return { user, businessId: id };
}

const future = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

const productBody = (over: Record<string, unknown> = {}) => ({
  name: 'Basmati 1121',
  category: 'RICE',
  priceFrom: '1150.00',
  priceTo: '1240.00',
  moq: '25',
  leadTimeMinDays: 14,
  leadTimeMaxDays: 21,
  ...over,
});

describe('marketplace: products', () => {
  it('lets verified suppliers list products and buyers browse them', async () => {
    const supplier = await trader('psup', 'SUPPLIER');
    const buyer = await trader('pbuy', 'BUYER');

    const created = await ctx
      .http()
      .post(api('/products'))
      .set(supplier.user.auth)
      .send(productBody({ name: 'Zeta Rice Special' }))
      .expect(201);
    expect(created.body.data).toMatchObject({
      category: 'RICE',
      priceFrom: '1150.00',
      supplier: { id: supplier.businessId, verified: true },
    });

    const list = await ctx
      .http()
      .get(api('/products?search=zeta&category=RICE&maxPrice=1200'))
      .set(buyer.user.auth)
      .expect(200);
    expect(list.body.data.map((p: { id: string }) => p.id)).toEqual([created.body.data.id]);
    await ctx
      .http()
      .get(api('/products?search=zeta&maxPrice=1000'))
      .set(buyer.user.auth)
      .expect(200)
      .expect((r) => expect(r.body.data).toHaveLength(0));
  });

  it('rejects unverified suppliers, buyers and bad prices', async () => {
    const unverified = await trader('pun', 'SUPPLIER', false);
    await ctx
      .http()
      .post(api('/products'))
      .set(unverified.user.auth)
      .send(productBody())
      .expect(403);

    const supplier = await trader('pv', 'SUPPLIER');
    const buyer = await trader('pvb', 'BUYER');
    await ctx.http().post(api('/products')).set(buyer.user.auth).send(productBody()).expect(403);
    await ctx
      .http()
      .post(api('/products'))
      .set(supplier.user.auth)
      .send(productBody({ priceFrom: '2000.00', priceTo: '1000.00' }))
      .expect(400);
  });

  it('hides products of unverified suppliers and inactive products from buyers', async () => {
    const supplier = await trader('phide', 'SUPPLIER');
    const buyer = await trader('phideb', 'BUYER');
    const p = await ctx
      .http()
      .post(api('/products'))
      .set(supplier.user.auth)
      .send(productBody({ name: 'Hidden Yam' }))
      .expect(201);
    await ctx
      .http()
      .patch(api(`/products/${p.body.data.id}`))
      .set(supplier.user.auth)
      .send({ isActive: false })
      .expect(200);
    await ctx
      .http()
      .get(api(`/products/${p.body.data.id}`))
      .set(buyer.user.auth)
      .expect(404);
    // The owner can still open it, and sees it in their own list.
    await ctx
      .http()
      .get(api(`/products/${p.body.data.id}`))
      .set(supplier.user.auth)
      .expect(200);
    const mine = await ctx
      .http()
      .get(api('/products?mine=true'))
      .set(supplier.user.auth)
      .expect(200);
    expect(mine.body.data.map((x: { id: string }) => x.id)).toContain(p.body.data.id);
  });
});

describe('marketplace: quotation to order', () => {
  it('runs request -> price -> accept -> ship -> deliver with notifications', async () => {
    const supplier = await trader('qsup', 'SUPPLIER');
    const buyer = await trader('qbuy', 'BUYER');
    const stranger = await trader('qstr', 'BUYER');
    const product = (
      await ctx
        .http()
        .post(api('/products'))
        .set(supplier.user.auth)
        .send(productBody())
        .expect(201)
    ).body.data;

    const request = {
      productId: product.id,
      quantity: '100',
      incoterm: 'CIF',
      destinationPort: 'Jebel Ali',
      neededBy: future(30),
    };
    // below MOQ, past date, and a supplier cannot request
    await ctx
      .http()
      .post(api('/quotations'))
      .set(buyer.user.auth)
      .send({ ...request, quantity: '5' })
      .expect(422);
    await ctx
      .http()
      .post(api('/quotations'))
      .set(buyer.user.auth)
      .send({ ...request, neededBy: '2020-01-01' })
      .expect(422);
    await ctx.http().post(api('/quotations')).set(supplier.user.auth).send(request).expect(403);

    const q = (
      await ctx.http().post(api('/quotations')).set(buyer.user.auth).send(request).expect(201)
    ).body.data;
    expect(q).toMatchObject({ status: 'REQUESTED', quantity: '100.00', unitPrice: null });

    // privacy: only the two parties can open it
    await ctx
      .http()
      .get(api(`/quotations/${q.id}`))
      .set(stranger.user.auth)
      .expect(404);
    await ctx
      .http()
      .get(api(`/quotations/${q.id}`))
      .set(supplier.user.auth)
      .expect(200);

    // the supplier was told, and the buyer cannot price their own request
    const supplierNotes = await ctx
      .http()
      .get(api('/notifications'))
      .set(supplier.user.auth)
      .expect(200);
    expect(supplierNotes.body.data[0]).toMatchObject({
      kind: 'QUOTE',
      read: false,
      href: `/quote/${q.id}`,
    });
    await ctx
      .http()
      .post(api(`/quotations/${q.id}/respond`))
      .set(buyer.user.auth)
      .send({ unitPrice: '1185', validDays: 7 })
      .expect(403);
    await ctx
      .http()
      .post(api(`/quotations/${q.id}/accept`))
      .set(buyer.user.auth)
      .expect(409); // not priced yet

    const priced = (
      await ctx
        .http()
        .post(api(`/quotations/${q.id}/respond`))
        .set(supplier.user.auth)
        .send({ unitPrice: '1185', validDays: 7 })
        .expect(201)
    ).body.data;
    expect(priced).toMatchObject({
      status: 'QUOTED',
      unitPrice: '1185.00',
      totalPrice: '118500.00',
    });

    const accepted = (
      await ctx
        .http()
        .post(api(`/quotations/${q.id}/accept`))
        .set(buyer.user.auth)
        .expect(201)
    ).body.data;
    expect(accepted.status).toBe('ACCEPTED');
    expect(accepted.orderId).toBeTruthy();
    await ctx
      .http()
      .post(api(`/quotations/${q.id}/accept`))
      .set(buyer.user.auth)
      .expect(409); // only once

    const order = (
      await ctx
        .http()
        .get(api(`/orders/${accepted.orderId}`))
        .set(buyer.user.auth)
        .expect(200)
    ).body.data;
    expect(order).toMatchObject({
      status: 'PREPARING',
      totalPrice: '118500.00',
      quotationId: q.id,
    });
    expect(order.reference).toBe(`MK-${order.orderNumber}`);
    await ctx
      .http()
      .get(api(`/orders/${order.id}`))
      .set(stranger.user.auth)
      .expect(404);

    // only the supplier ships; transitions are ordered
    await ctx
      .http()
      .patch(api(`/orders/${order.id}/status`))
      .set(buyer.user.auth)
      .send({ status: 'IN_TRANSIT' })
      .expect(403);
    await ctx
      .http()
      .patch(api(`/orders/${order.id}/status`))
      .set(supplier.user.auth)
      .send({ status: 'DELIVERED' })
      .expect(409);
    await ctx
      .http()
      .patch(api(`/orders/${order.id}/status`))
      .set(supplier.user.auth)
      .send({ status: 'IN_TRANSIT', eta: future(20) })
      .expect(200);
    const done = await ctx
      .http()
      .patch(api(`/orders/${order.id}/status`))
      .set(supplier.user.auth)
      .send({ status: 'DELIVERED' })
      .expect(200);
    expect(done.body.data.status).toBe('DELIVERED');
    await ctx
      .http()
      .patch(api(`/orders/${order.id}/status`))
      .set(supplier.user.auth)
      .send({ status: 'CANCELLED' })
      .expect(409);

    // lists are scoped to the caller's own side
    const buyerOrders = await ctx.http().get(api('/orders')).set(buyer.user.auth).expect(200);
    expect(buyerOrders.body.data.map((o: { id: string }) => o.id)).toEqual([order.id]);
    const strangerOrders = await ctx.http().get(api('/orders')).set(stranger.user.auth).expect(200);
    expect(strangerOrders.body.data).toHaveLength(0);

    const buyerNotes = await ctx.http().get(api('/notifications')).set(buyer.user.auth).expect(200);
    expect(buyerNotes.body.data.map((n: { title: string }) => n.title)).toEqual(
      expect.arrayContaining(['Quotation ready', 'Shipment departed', 'Order delivered']),
    );
    const unread = await ctx
      .http()
      .get(api('/notifications/unread-count'))
      .set(buyer.user.auth)
      .expect(200);
    expect(unread.body.data.count).toBeGreaterThanOrEqual(3);
    await ctx.http().post(api('/notifications/read-all')).set(buyer.user.auth).expect(201);
    const after = await ctx.http().get(api('/notifications/unread-count')).set(buyer.user.auth);
    expect(after.body.data.count).toBe(0);
  });

  it('lets a buyer cancel, a supplier decline, and treats expired offers as expired', async () => {
    const supplier = await trader('dsup', 'SUPPLIER');
    const buyer = await trader('dbuy', 'BUYER');
    const product = (
      await ctx
        .http()
        .post(api('/products'))
        .set(supplier.user.auth)
        .send(productBody())
        .expect(201)
    ).body.data;
    const make = async () =>
      (
        await ctx
          .http()
          .post(api('/quotations'))
          .set(buyer.user.auth)
          .send({
            productId: product.id,
            quantity: '30',
            incoterm: 'FOB',
            destinationPort: 'Dubai',
            neededBy: future(10),
          })
          .expect(201)
      ).body.data.id as string;

    const a = await make();
    await ctx
      .http()
      .post(api(`/quotations/${a}/cancel`))
      .set(buyer.user.auth)
      .expect(201);
    await ctx
      .http()
      .post(api(`/quotations/${a}/respond`))
      .set(supplier.user.auth)
      .send({ unitPrice: '1000', validDays: 3 })
      .expect(409);

    const b = await make();
    const declined = await ctx
      .http()
      .post(api(`/quotations/${b}/decline`))
      .set(supplier.user.auth)
      .expect(201);
    expect(declined.body.data.status).toBe('DECLINED');

    const c = await make();
    await ctx
      .http()
      .post(api(`/quotations/${c}/respond`))
      .set(supplier.user.auth)
      .send({ unitPrice: '1000', validDays: 3 })
      .expect(201);
    await ctx.prisma.quotation.update({
      where: { id: c },
      data: { validUntil: new Date(Date.now() - 1000) },
    });
    const view = await ctx
      .http()
      .get(api(`/quotations/${c}`))
      .set(buyer.user.auth)
      .expect(200);
    expect(view.body.data.status).toBe('EXPIRED');
    await ctx
      .http()
      .post(api(`/quotations/${c}/accept`))
      .set(buyer.user.auth)
      .expect(409);
    const expired = await ctx
      .http()
      .get(api('/quotations?status=EXPIRED'))
      .set(buyer.user.auth)
      .expect(200);
    expect(expired.body.data.map((x: { id: string }) => x.id)).toEqual([c]);
  });

  it('requires a verified buyer to request quotes', async () => {
    const supplier = await trader('usup', 'SUPPLIER');
    const buyer = await trader('ubuy', 'BUYER', false);
    const product = (
      await ctx
        .http()
        .post(api('/products'))
        .set(supplier.user.auth)
        .send(productBody())
        .expect(201)
    ).body.data;
    await ctx
      .http()
      .post(api('/quotations'))
      .set(buyer.user.auth)
      .send({
        productId: product.id,
        quantity: '30',
        incoterm: 'FOB',
        destinationPort: 'Dubai',
        neededBy: future(10),
      })
      .expect(403);
  });
});

describe('marketplace: chat', () => {
  it('opens one thread per pair, delivers messages and tracks unread', async () => {
    const supplier = await trader('csup', 'SUPPLIER');
    const buyer = await trader('cbuy', 'BUYER');
    const stranger = await trader('cstr', 'BUYER');

    const conv = (
      await ctx
        .http()
        .post(api('/conversations'))
        .set(buyer.user.auth)
        .send({ counterpartBusinessId: supplier.businessId })
        .expect(201)
    ).body.data;
    const again = await ctx
      .http()
      .post(api('/conversations'))
      .set(supplier.user.auth)
      .send({ counterpartBusinessId: buyer.businessId })
      .expect(201);
    expect(again.body.data.id).toBe(conv.id); // same thread from the other side
    await ctx
      .http()
      .post(api('/conversations'))
      .set(buyer.user.auth)
      .send({ counterpartBusinessId: buyer.businessId })
      .expect(404);

    await ctx
      .http()
      .post(api(`/conversations/${conv.id}/messages`))
      .set(buyer.user.auth)
      .send({ body: 'Can you ship before 20 Jan?' })
      .expect(201);
    await ctx
      .http()
      .post(api(`/conversations/${conv.id}/messages`))
      .set(buyer.user.auth)
      .send({ body: '   ' })
      .expect(400);
    await ctx
      .http()
      .get(api(`/conversations/${conv.id}/messages`))
      .set(stranger.user.auth)
      .expect(404);
    await ctx
      .http()
      .post(api(`/conversations/${conv.id}/messages`))
      .set(stranger.user.auth)
      .send({ body: 'hi' })
      .expect(404);

    const list = await ctx.http().get(api('/conversations')).set(supplier.user.auth).expect(200);
    expect(list.body.data[0]).toMatchObject({
      id: conv.id,
      unreadCount: 1,
      counterpart: { id: buyer.businessId },
      lastMessage: { body: 'Can you ship before 20 Jan?', mine: false },
    });

    const msgs = await ctx
      .http()
      .get(api(`/conversations/${conv.id}/messages`))
      .set(supplier.user.auth)
      .expect(200);
    expect(msgs.body.data).toMatchObject([{ body: 'Can you ship before 20 Jan?', mine: false }]);

    await ctx
      .http()
      .post(api(`/conversations/${conv.id}/read`))
      .set(supplier.user.auth)
      .expect(201);
    const after = await ctx.http().get(api('/conversations')).set(supplier.user.auth);
    expect(after.body.data[0].unreadCount).toBe(0);
  });
});
