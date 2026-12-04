// End-to-end check of the whole platform against a RUNNING local API, as the three kinds of user:
//   buyer app  -> supplier app -> admin console, through the same REST API the apps use.
//   pnpm --filter @makhzan/api e2e        (needs: db:seed, dev:passwords, API on :4000)
// Creates its own throwaway records and cleans up what it can. Refuses non-local API URLs.
import { ApiClient } from '@makhzan/api-client';

const BASE = process.env.API_URL ?? 'http://localhost:4000';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error('Local API only');
const PASSWORD = 'Makhzan-dev-2026';

let passed = 0;
const failures = [];
async function step(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`  FAIL ${name}\n       ${e?.message ?? e}`);
  }
}
const eq = (a, b, what) => {
  if (a !== b) throw new Error(`${what}: expected ${b}, got ${a}`);
};
const truthy = (v, what) => {
  if (!v) throw new Error(`${what}: expected a value`);
};
const rejects = async (p, status, what) => {
  const wanted = [status].flat();
  try {
    await p;
  } catch (e) {
    if (wanted.includes(e?.status) || wanted.includes(e?.statusCode)) return;
    throw new Error(`${what}: expected HTTP ${status}, got ${e?.status ?? e?.message}`);
  }
  throw new Error(`${what}: expected HTTP ${status} but the call succeeded`);
};

async function signIn(email, clientType) {
  const anon = new ApiClient({ baseUrl: BASE });
  const session = await anon.auth.login({ email, password: PASSWORD, clientType });
  const tokens = session.tokens ?? session.data?.tokens;
  const api = new ApiClient({ baseUrl: BASE, tokenProvider: { getAccessToken: () => tokens.accessToken } });
  return api;
}

console.log(`Makhzan end-to-end check against ${BASE}\n`);
const buyer = await signIn('buyer.dev@example.test', 'MOBILE').catch((e) => (console.log('buyer login failed', e.message), null));
const supplier = await signIn('supplier.dev@example.test', 'MOBILE').catch((e) => (console.log('supplier login failed', e.message), null));
const admin = await signIn('admin.dev@example.test', 'ADMIN').catch((e) => (console.log('admin login failed', e.message), null));
if (!buyer || !supplier || !admin) process.exit(1);

const tag = `e2e-${Date.now()}`;
const ctx = {};

console.log('Supplier app');
await step('lists the supplier business memberships', async () => {
  const m = await supplier.businesses.memberships();
  const mine = m.find((b) => b.businessType === 'SUPPLIER' || b.businessType === 'BOTH');
  truthy(mine, 'supplier business');
  ctx.supplierBiz = mine.businessId ?? mine.id;
});
await step('publishes a product', async () => {
  const p = await supplier.products.create({
    businessId: ctx.supplierBiz,
    name: `Test Basmati ${tag}`,
    category: 'RICE',
    priceFrom: '1100.00',
    priceTo: '1200.00',
    moq: '10.00',
    leadTimeMinDays: 7,
    leadTimeMaxDays: 14,
    origin: 'Punjab',
    packaging: '25 kg bags',
  });
  ctx.product = p;
  eq(p.isActive, true, 'new product active');
});

console.log('\nBuyer app');
await step('sees the new product in the marketplace', async () => {
  const page = await buyer.products.list({ search: tag });
  eq(page.items?.length ?? page.length, 1, 'product search hits');
});
await step('requests a quotation', async () => {
  const mem = await buyer.businesses.memberships();
  const b = mem.find((x) => x.businessType === 'BUYER' || x.businessType === 'BOTH');
  truthy(b, 'buyer business');
  ctx.buyerBiz = b.businessId ?? b.id;
  const next = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  ctx.quote = await buyer.quotations.request({
    businessId: ctx.buyerBiz,
    productId: ctx.product.id,
    quantity: '20.00',
    incoterm: 'CIF',
    destinationPort: 'Jebel Ali',
    neededBy: next,
    notes: tag,
  });
  eq(ctx.quote.status, 'REQUESTED', 'quotation status');
});

console.log('\nSupplier app (answers)');
await step('sees the request and was notified', async () => {
  const list = await supplier.quotations.list({ status: 'REQUESTED', businessId: ctx.supplierBiz });
  truthy((list.items ?? list).some((q) => q.id === ctx.quote.id), 'request visible to supplier');
  const n = await supplier.notifications.list({ unreadOnly: true });
  truthy((n.items ?? n).length > 0, 'supplier notification');
});
await step('sends a price', async () => {
  const q = await supplier.quotations.respond(ctx.quote.id, { businessId: ctx.supplierBiz, unitPrice: '1150.00', validDays: 7, supplierNote: 'e2e' });
  eq(q.status, 'QUOTED', 'status');
  eq(q.totalPrice, '23000.00', 'total = 20 MT x 1150');
});
await step('buyer cannot see a stranger business data (isolation)', async () => {
  await rejects(buyer.quotations.respond(ctx.quote.id, { businessId: ctx.buyerBiz, unitPrice: '1.00', validDays: 1 }), [403, 404], 'buyer responding');
});

console.log('\nBuyer app (accepts)');
await step('accepts the offer and an order appears', async () => {
  const q = await buyer.quotations.accept(ctx.quote.id, { businessId: ctx.buyerBiz });
  eq(q.status, 'ACCEPTED', 'status');
  truthy(q.orderId, 'order id');
  ctx.orderId = q.orderId;
  const o = await buyer.orders.get(ctx.orderId, { businessId: ctx.buyerBiz });
  eq(o.status, 'PREPARING', 'order status');
  eq(o.totalPrice, '23000.00', 'order total copied');
});
await step('cannot accept twice', async () => {
  await rejects(buyer.quotations.accept(ctx.quote.id, { businessId: ctx.buyerBiz }), 409, 'second accept');
});

console.log('\nSupplier app (fulfils)');
await step('ships then delivers', async () => {
  const eta = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);
  const a = await supplier.orders.updateStatus(ctx.orderId, { businessId: ctx.supplierBiz, status: 'IN_TRANSIT', eta });
  eq(a.status, 'IN_TRANSIT', 'in transit');
  const b = await supplier.orders.updateStatus(ctx.orderId, { businessId: ctx.supplierBiz, status: 'DELIVERED' });
  eq(b.status, 'DELIVERED', 'delivered');
});
await step('delivered order cannot be changed back', async () => {
  await rejects(supplier.orders.updateStatus(ctx.orderId, { businessId: ctx.supplierBiz, status: 'CANCELLED' }), 409, 'cancel delivered');
});

console.log('\nChat (both apps)');
await step('buyer and supplier exchange messages', async () => {
  const c = await buyer.conversations.start({ businessId: ctx.buyerBiz, counterpartBusinessId: ctx.supplierBiz });
  await buyer.conversations.send(c.id, { businessId: ctx.buyerBiz, body: `hello ${tag}` });
  const sc = await supplier.conversations.list({ businessId: ctx.supplierBiz });
  const conv = (sc.items ?? sc).find((x) => x.id === c.id);
  truthy(conv, 'conversation visible to supplier');
  truthy(conv.unreadCount >= 1, 'unread count');
  await supplier.conversations.send(c.id, { businessId: ctx.supplierBiz, body: 'reply' });
  const msgs = await buyer.conversations.messages(c.id, { businessId: ctx.buyerBiz });
  truthy((msgs.items ?? msgs).some((m) => !m.mine), 'buyer sees supplier reply');
});

console.log('\nAdmin console');
await step('overview and marketplace overview reflect the trade', async () => {
  const ov = await admin.admin.overview();
  truthy(ov.users.total > 0, 'users counted');
  const m = await admin.admin.marketplaceOverview();
  truthy(m.orders.byStatus.DELIVERED >= 1, 'delivered order counted');
  truthy(Number(m.deliveredValue) >= 23000, 'delivered value');
  truthy(m.topSuppliers.length > 0, 'top suppliers');
});
await step('sees the product, quotation and order', async () => {
  const p = await admin.admin.products({ search: tag });
  eq(p.items.length, 1, 'admin product search');
  const q = await admin.admin.quotations({ search: tag });
  truthy(q.items.some((x) => x.id === ctx.quote.id), 'admin quotation');
  const o = await admin.admin.orders({ status: 'DELIVERED' });
  truthy(o.items.some((x) => x.id === ctx.orderId), 'admin order');
});
await step('hides the product (moderation) and buyers stop seeing it', async () => {
  const p = await admin.admin.setProductStatus(ctx.product.id, { isActive: false, reason: 'e2e check' });
  eq(p.isActive, false, 'hidden');
  const page = await buyer.products.list({ search: tag });
  eq((page.items ?? page).length, 0, 'buyer sees hidden product');
  await admin.admin.setProductStatus(ctx.product.id, { isActive: true });
});
await step('cancels a fresh order as admin', async () => {
  const next = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const q = await buyer.quotations.request({ businessId: ctx.buyerBiz, productId: ctx.product.id, quantity: '10.00', incoterm: 'FOB', destinationPort: 'Karachi', neededBy: next });
  await supplier.quotations.respond(q.id, { businessId: ctx.supplierBiz, unitPrice: '1100.00', validDays: 5 });
  const acc = await buyer.quotations.accept(q.id, { businessId: ctx.buyerBiz });
  const o = await admin.admin.cancelOrder(acc.orderId, { reason: 'e2e cancel' });
  eq(o.status, 'CANCELLED', 'cancelled');
  await rejects(admin.admin.cancelOrder(acc.orderId, { reason: 'again' }), 409, 'cancel twice');
});
await step('announcement reaches buyers', async () => {
  const r = await admin.admin.announce({ title: `Notice ${tag}`, body: 'Scheduled maintenance tonight.', audience: 'BUYERS' });
  truthy(r.recipients >= 1, 'recipients');
  const n = await buyer.notifications.list({ unreadOnly: true });
  truthy((n.items ?? n).some((x) => x.title.includes(tag)), 'buyer received announcement');
});
await step('user detail, suspend and reactivate', async () => {
  const users = await admin.admin.users({ search: 'supplier.dev' });
  const u = users.items[0];
  const d = await admin.admin.user(u.id);
  truthy(d.businesses.length >= 1, 'user businesses');
  const s = await admin.admin.setUserStatus(u.id, { status: 'SUSPENDED', reason: 'e2e check' });
  eq(s.status, 'SUSPENDED', 'suspended');
  await rejects(signIn('supplier.dev@example.test', 'MOBILE').then(() => { throw Object.assign(new Error('login succeeded'), {}); }), 403, 'suspended login');
  const r = await admin.admin.setUserStatus(u.id, { status: 'ACTIVE' });
  eq(r.status, 'ACTIVE', 'reactivated');
});
await step('admin cannot suspend self; customers cannot use admin routes', async () => {
  const me = await admin.auth.me();
  await rejects(admin.admin.setUserStatus(me.id, { status: 'SUSPENDED' }), 409, 'self suspend');
  await rejects(buyer.admin.overview(), 403, 'buyer on admin route');
  // A suspended user's old sessions are dead, so use a fresh sign-in.
  const freshSupplier = await signIn('supplier.dev@example.test', 'MOBILE');
  await rejects(freshSupplier.admin.marketplaceOverview(), 403, 'supplier on admin route');
  await rejects(supplier.orders.list(), 401, 'suspended user old session');
});
await step('every action left an audit trail', async () => {
  const logs = await admin.admin.auditLogs({ search: 'admin.' });
  truthy(logs.items.some((l) => l.action === 'admin.product.deactivate'), 'product audit');
  truthy(logs.items.some((l) => l.action === 'admin.order.cancel'), 'order audit');
  truthy(logs.items.some((l) => l.action === 'admin.user.suspended'), 'user audit');
});

// Leave the shared dev database tidy: hide every listing this script (or an earlier run) created.
await step('cleans up its own test listings', async () => {
  const left = await admin.admin.products({ search: 'Test Basmati e2e-', isActive: true, pageSize: 50 });
  for (const item of left.items) await admin.admin.setProductStatus(item.id, { isActive: false, reason: 'e2e cleanup' });
  const after = await admin.admin.products({ search: 'Test Basmati e2e-', isActive: true });
  eq(after.items.length, 0, 'test listings still live');
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  console.log('Failed:', failures.join('; '));
  process.exit(1);
}
