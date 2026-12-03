import type { Response } from 'supertest';
import { TEST_PASSWORD, createActiveUser, login, type TestContext } from './test-app.js';

export const api = (path: string) => `/api/v1${path}`;

export interface TestUser {
  email: string;
  id: string;
  token: string;
  /** `Authorization` header object for supertest `.set()`. */
  auth: { Authorization: string };
}

async function signIn(
  ctx: TestContext,
  label: string,
  role: string | null,
  client: 'WEB' | 'ADMIN',
): Promise<TestUser> {
  const { email } = await createActiveUser(ctx, label.toLowerCase(), role);
  const res = await login(ctx, email, TEST_PASSWORD, client);
  const token = res.body.data.tokens.accessToken as string;
  return {
    email,
    id: res.body.data.user.id as string,
    token,
    auth: { Authorization: `Bearer ${token}` },
  };
}

/** A verified account with no role yet (the state of a freshly registered customer). */
export const newCustomer = (ctx: TestContext, label: string) => signIn(ctx, label, null, 'WEB');
/** A platform administrator holding every permission, signed in to the admin client. */
export const newAdmin = (ctx: TestContext, label = 'admin') => signIn(ctx, label, 'ADMIN', 'ADMIN');
/** Read-only staff (user/business/document read, no verification rights). */
export const newSupport = (ctx: TestContext, label = 'support') =>
  signIn(ctx, label, 'SUPPORT', 'ADMIN');

let counter = 0;
/** Minimal valid business payload with a unique name and registration number. */
export function businessPayload(
  ctx: TestContext,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  counter += 1;
  const tag = ctx.email('biz').split('@')[0] ?? 'biz';
  return {
    legalName: `${tag} Trading ${counter}`,
    businessType: 'BUYER',
    country: 'AE',
    city: 'Dubai',
    registrationNumber: `REG-${tag}-${counter}`,
    ...overrides,
  };
}

export async function createBusiness(
  ctx: TestContext,
  owner: TestUser,
  overrides: Record<string, unknown> = {},
): Promise<{ id: string; res: Response }> {
  const res = await ctx
    .http()
    .post(api('/businesses'))
    .set(owner.auth)
    .send(businessPayload(ctx, overrides));
  if (res.status !== 201)
    throw new Error(`createBusiness failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { id: res.body.data.id as string, res };
}

/** Invites `invitee` into the business and accepts on their behalf (as they would). */
export async function addMember(
  ctx: TestContext,
  owner: TestUser,
  businessId: string,
  invitee: TestUser,
  role: 'OWNER' | 'ADMIN' | 'MEMBER' = 'MEMBER',
): Promise<string> {
  const invite = await ctx
    .http()
    .post(api(`/businesses/${businessId}/members/invite`))
    .set(owner.auth)
    .send({ email: invitee.email, role })
    .expect(201);
  await ctx
    .http()
    .post(api(`/businesses/${businessId}/members/accept`))
    .set(invitee.auth)
    .expect(200);
  return invite.body.data.id as string;
}

export const auditActions = async (ctx: TestContext, businessId: string): Promise<string[]> =>
  (
    await ctx.prisma.auditLog.findMany({ where: { businessId }, orderBy: { createdAt: 'asc' } })
  ).map((a) => a.action);
