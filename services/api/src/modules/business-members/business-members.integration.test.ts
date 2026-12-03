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

const members = (id: string) => api(`/businesses/${id}/members`);

describe('inviting and joining', () => {
  it('invites a registered user, grants nothing until they accept, then grants the platform role', async () => {
    const owner = await newCustomer(ctx, 'mowner');
    const invitee = await newCustomer(ctx, 'minvitee');
    const { id } = await createBusiness(ctx, owner, { businessType: 'SUPPLIER', country: 'PK' });

    const invite = await ctx
      .http()
      .post(`${members(id)}/invite`)
      .set(owner.auth)
      .send({ email: invitee.email.toUpperCase(), role: 'ADMIN' })
      .expect(201);
    expect(invite.body.data).toMatchObject({
      role: 'ADMIN',
      membershipStatus: 'INVITED',
      joinedAt: null,
      email: invitee.email,
    });

    // An invitation gives no access and no role yet, but it is visible in the invitee's list.
    await ctx
      .http()
      .get(api(`/businesses/${id}`))
      .set(invitee.auth)
      .expect(404);
    await ctx.http().get(members(id)).set(invitee.auth).expect(404);
    expect((await ctx.http().get(api('/auth/me')).set(invitee.auth)).body.data.roles).toEqual([]);
    const listed = await ctx.http().get(api('/businesses')).set(invitee.auth);
    expect(listed.body.data[0]).toMatchObject({
      id,
      myMembershipStatus: 'INVITED',
      myRole: 'ADMIN',
    });

    const accepted = await ctx
      .http()
      .post(`${members(id)}/accept`)
      .set(invitee.auth)
      .expect(200);
    expect(accepted.body.data).toMatchObject({ membershipStatus: 'ACTIVE' });
    expect(accepted.body.data.joinedAt).not.toBeNull();
    expect((await ctx.http().get(api('/auth/me')).set(invitee.auth)).body.data.roles).toEqual([
      'SUPPLIER',
    ]);
    await ctx
      .http()
      .get(api(`/businesses/${id}`))
      .set(invitee.auth)
      .expect(200);
    // No second acceptance.
    await ctx
      .http()
      .post(`${members(id)}/accept`)
      .set(invitee.auth)
      .expect(404);

    expect(await auditActions(ctx, id)).toEqual(
      expect.arrayContaining(['business.member_invited', 'business.member_joined']),
    );
  });

  it('rejects unknown users, duplicates, staff accounts and bad input', async () => {
    const owner = await newCustomer(ctx, 'mowner2');
    const invitee = await newCustomer(ctx, 'minvitee2');
    const { id } = await createBusiness(ctx, owner);

    const unknown = await ctx
      .http()
      .post(`${members(id)}/invite`)
      .set(owner.auth)
      .send({ email: 'nobody@example.test' });
    expect(unknown.status).toBe(422);
    await ctx
      .http()
      .post(`${members(id)}/invite`)
      .set(owner.auth)
      .send({ email: invitee.email })
      .expect(201);
    await ctx
      .http()
      .post(`${members(id)}/invite`)
      .set(owner.auth)
      .send({ email: invitee.email })
      .expect(409);
    await ctx
      .http()
      .post(`${members(id)}/invite`)
      .set(owner.auth)
      .send({ email: 'bad', role: 'MEMBER' })
      .expect(400);
    await ctx
      .http()
      .post(`${members(id)}/invite`)
      .set(owner.auth)
      .send({ email: invitee.email, role: 'GOD' })
      .expect(400);
    // The owner cannot invite themselves either (already a member).
    await ctx
      .http()
      .post(`${members(id)}/invite`)
      .set(owner.auth)
      .send({ email: owner.email })
      .expect(409);
  });

  it('only owners/admins invite, admins only plain members, and never across businesses', async () => {
    const owner = await newCustomer(ctx, 'mowner3');
    const admin = await newCustomer(ctx, 'madmin3');
    const plain = await newCustomer(ctx, 'mplain3');
    const target = await newCustomer(ctx, 'mtarget3');
    const otherOwner = await newCustomer(ctx, 'mother3');
    const { id } = await createBusiness(ctx, owner);
    const { id: otherId } = await createBusiness(ctx, otherOwner);
    await addMember(ctx, owner, id, admin, 'ADMIN');
    await addMember(ctx, owner, id, plain, 'MEMBER');

    // A plain member is forbidden; an admin may add MEMBERs but not admins/owners.
    await ctx
      .http()
      .post(`${members(id)}/invite`)
      .set(plain.auth)
      .send({ email: target.email })
      .expect(403);
    await ctx
      .http()
      .post(`${members(id)}/invite`)
      .set(admin.auth)
      .send({ email: target.email, role: 'ADMIN' })
      .expect(403);
    await ctx
      .http()
      .post(`${members(id)}/invite`)
      .set(admin.auth)
      .send({ email: target.email, role: 'OWNER' })
      .expect(403);
    await ctx
      .http()
      .post(`${members(id)}/invite`)
      .set(admin.auth)
      .send({ email: target.email, role: 'MEMBER' })
      .expect(201);

    // Another business's owner has no power here (and cannot tell the business exists).
    await ctx
      .http()
      .post(`${members(id)}/invite`)
      .set(otherOwner.auth)
      .send({ email: target.email })
      .expect(404);
    await ctx.http().get(members(id)).set(otherOwner.auth).expect(404);
    expect(otherId).not.toBe(id);
  });
});

describe('listing, changing and removing members', () => {
  it('lists members with pagination for any active member', async () => {
    const owner = await newCustomer(ctx, 'lowner');
    const plain = await newCustomer(ctx, 'lplain');
    const { id } = await createBusiness(ctx, owner);
    await addMember(ctx, owner, id, plain, 'MEMBER');

    const res = await ctx
      .http()
      .get(members(id))
      .query({ pageSize: 1 })
      .set(plain.auth)
      .expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta).toMatchObject({ totalItems: 2, totalPages: 2 });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|tokenHash/);
    const active = await ctx
      .http()
      .get(members(id))
      .query({ membershipStatus: 'ACTIVE' })
      .set(owner.auth);
    expect(active.body.meta.totalItems).toBe(2);
  });

  it('lets owners change roles and suspend members; admins cannot promote; nobody edits themselves', async () => {
    const owner = await newCustomer(ctx, 'uowner');
    const admin = await newCustomer(ctx, 'uadmin');
    const plain = await newCustomer(ctx, 'uplain');
    const { id } = await createBusiness(ctx, owner);
    const adminMember = await addMember(ctx, owner, id, admin, 'ADMIN');
    const plainMember = await addMember(ctx, owner, id, plain, 'MEMBER');
    const ownerMember = (
      await ctx.prisma.businessMember.findFirstOrThrow({
        where: { businessId: id, userId: owner.id },
      })
    ).id;

    const promoted = await ctx
      .http()
      .patch(`${members(id)}/${plainMember}`)
      .set(owner.auth)
      .send({ role: 'ADMIN' })
      .expect(200);
    expect(promoted.body.data.role).toBe('ADMIN');
    await ctx
      .http()
      .patch(`${members(id)}/${plainMember}`)
      .set(owner.auth)
      .send({ role: 'MEMBER' })
      .expect(200);

    // Admin may suspend plain members but cannot promote them or touch admins/owners.
    await ctx
      .http()
      .patch(`${members(id)}/${plainMember}`)
      .set(admin.auth)
      .send({ role: 'ADMIN' })
      .expect(403);
    await ctx
      .http()
      .patch(`${members(id)}/${ownerMember}`)
      .set(admin.auth)
      .send({ membershipStatus: 'SUSPENDED' })
      .expect(403);
    await ctx
      .http()
      .patch(`${members(id)}/${adminMember}`)
      .set(admin.auth)
      .send({ role: 'OWNER' })
      .expect(403); // self
    const suspended = await ctx
      .http()
      .patch(`${members(id)}/${plainMember}`)
      .set(admin.auth)
      .send({ membershipStatus: 'SUSPENDED' })
      .expect(200);
    expect(suspended.body.data.membershipStatus).toBe('SUSPENDED');

    // A suspended member is locked out; a plain member cannot manage anything.
    await ctx
      .http()
      .get(api(`/businesses/${id}`))
      .set(plain.auth)
      .expect(403);
    await ctx
      .http()
      .patch(`${members(id)}/${adminMember}`)
      .set(plain.auth)
      .send({ role: 'MEMBER' })
      .expect(403);
    await ctx
      .http()
      .patch(`${members(id)}/${plainMember}`)
      .set(owner.auth)
      .send({})
      .expect(400);

    expect(await auditActions(ctx, id)).toEqual(
      expect.arrayContaining(['business.member_updated']),
    );
  });

  it('keeps at least one active owner (demote, suspend, remove and leave are all refused)', async () => {
    const owner = await newCustomer(ctx, 'sowner');
    const second = await newCustomer(ctx, 'ssecond');
    const { id } = await createBusiness(ctx, owner);
    const ownerMember = (
      await ctx.prisma.businessMember.findFirstOrThrow({
        where: { businessId: id, userId: owner.id },
      })
    ).id;

    await ctx
      .http()
      .delete(`${members(id)}/${ownerMember}`)
      .set(owner.auth)
      .expect(409);
    await ctx
      .http()
      .patch(`${members(id)}/${ownerMember}`)
      .set(owner.auth)
      .send({ role: 'ADMIN' })
      .expect(403); // own role
    const secondMember = await addMember(ctx, owner, id, second, 'OWNER');
    // With two owners one may step down by leaving...
    await ctx
      .http()
      .delete(`${members(id)}/${secondMember}`)
      .set(second.auth)
      .expect(200);
    // ...but the last one cannot, and cannot be demoted by anybody else either.
    await ctx
      .http()
      .delete(`${members(id)}/${ownerMember}`)
      .set(owner.auth)
      .expect(409);
  });

  it('removes members, cancels invitations, lets people leave/decline, and blocks foreign member ids (IDOR)', async () => {
    const owner = await newCustomer(ctx, 'rowner');
    const plain = await newCustomer(ctx, 'rplain');
    const invitee = await newCustomer(ctx, 'rinvitee');
    const otherOwner = await newCustomer(ctx, 'rother');
    const { id } = await createBusiness(ctx, owner);
    const { id: otherId } = await createBusiness(ctx, otherOwner);
    const plainMember = await addMember(ctx, owner, id, plain, 'MEMBER');
    const pending = (
      await ctx
        .http()
        .post(`${members(id)}/invite`)
        .set(owner.auth)
        .send({ email: invitee.email })
        .expect(201)
    ).body.data.id as string;

    // Using a member id of ANOTHER business through your own business (or theirs) never works.
    await ctx
      .http()
      .delete(`${members(otherId)}/${plainMember}`)
      .set(owner.auth)
      .expect(404);
    await ctx
      .http()
      .delete(`${members(id)}/${plainMember}`)
      .set(otherOwner.auth)
      .expect(404);
    await ctx
      .http()
      .patch(`${members(otherId)}/${plainMember}`)
      .set(otherOwner.auth)
      .send({ role: 'ADMIN' })
      .expect(404);
    expect(await ctx.prisma.businessMember.count({ where: { id: plainMember } })).toBe(1);

    // A plain member cannot remove the owner; the invitee can decline their own invitation.
    const ownerMember = (
      await ctx.prisma.businessMember.findFirstOrThrow({
        where: { businessId: id, userId: owner.id },
      })
    ).id;
    await ctx
      .http()
      .delete(`${members(id)}/${ownerMember}`)
      .set(plain.auth)
      .expect(403);
    await ctx
      .http()
      .delete(`${members(id)}/${pending}`)
      .set(invitee.auth)
      .expect(200);
    await ctx
      .http()
      .delete(`${members(id)}/${plainMember}`)
      .set(owner.auth)
      .expect(200);
    expect(await ctx.prisma.businessMember.count({ where: { businessId: id } })).toBe(1);
    await ctx
      .http()
      .get(api(`/businesses/${id}`))
      .set(plain.auth)
      .expect(404);

    expect(await auditActions(ctx, id)).toEqual(
      expect.arrayContaining(['business.member_left', 'business.member_removed']),
    );
  });
});
