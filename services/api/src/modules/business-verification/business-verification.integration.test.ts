import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addMember,
  api,
  auditActions,
  createBusiness,
  newAdmin,
  newCustomer,
  newSupport,
  type TestUser,
} from '../../test/business-helpers.js';
import { createTestApp, type TestContext } from '../../test/test-app.js';

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestApp();
});
afterAll(async () => {
  await ctx.cleanup();
});

const doc = (overrides: Record<string, unknown> = {}) => ({
  documentType: 'BUSINESS_REGISTRATION',
  fileName: 'registration.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 120_000,
  ...overrides,
});

/** A supplier business with its profile and one document, ready to submit. */
async function readyBusiness(
  label: string,
): Promise<{ owner: TestUser; id: string; documentId: string }> {
  const owner = await newCustomer(ctx, label);
  const { id } = await createBusiness(ctx, owner, { businessType: 'SUPPLIER', country: 'PK' });
  await ctx
    .http()
    .post(api('/suppliers/profile'))
    .set(owner.auth)
    .send({ businessId: id })
    .expect(201);
  const res = await ctx
    .http()
    .post(api(`/businesses/${id}/documents`))
    .set(owner.auth)
    .send(doc())
    .expect(201);
  return { owner, id, documentId: res.body.data.id as string };
}

describe('documents (metadata only)', () => {
  it('registers metadata with a server-generated storage key and never returns it', async () => {
    const owner = await newCustomer(ctx, 'docowner');
    const { id } = await createBusiness(ctx, owner);
    const res = await ctx
      .http()
      .post(api(`/businesses/${id}/documents`))
      .set(owner.auth)
      // A hostile client tries to choose the storage key, status and reviewer.
      .send({
        ...doc({ fileName: 'tax.pdf', documentType: 'TAX_CERTIFICATE' }),
        storageKey: '../../etc/passwd',
        status: 'APPROVED',
        reviewedById: owner.id,
      })
      .expect(201);

    expect(res.body.data).toMatchObject({
      businessId: id,
      documentType: 'TAX_CERTIFICATE',
      verificationStatus: 'PENDING',
      fileName: 'tax.pdf',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/storageKey|checksum|businesses\//);
    const stored = await ctx.prisma.businessDocument.findUniqueOrThrow({
      where: { id: res.body.data.id },
    });
    expect(stored.storageKey).toMatch(
      new RegExp(`^businesses/${id}/documents/[0-9a-f-]{36}-tax\\.pdf$`),
    );
    expect(stored.status).toBe('PENDING');
    expect(stored.uploadedById).toBe(owner.id);
    expect(await auditActions(ctx, id)).toContain('business.document_registered');

    const list = await ctx
      .http()
      .get(api(`/businesses/${id}/documents`))
      .set(owner.auth)
      .expect(200);
    expect(list.body.meta.totalItems).toBe(1);
  });

  it('validates metadata and enforces membership', async () => {
    const owner = await newCustomer(ctx, 'docowner2');
    const member = await newCustomer(ctx, 'docmember2');
    const outsider = await newCustomer(ctx, 'docoutsider2');
    const { id } = await createBusiness(ctx, owner);
    await addMember(ctx, owner, id, member, 'MEMBER');

    for (const body of [
      doc({ mimeType: 'application/x-msdownload' }),
      doc({ sizeBytes: 50 * 1024 * 1024 }),
      doc({ sizeBytes: 0 }),
      doc({ fileName: '../../secret.pdf' }),
      doc({ documentType: 'PASSPORT' }),
    ]) {
      await ctx
        .http()
        .post(api(`/businesses/${id}/documents`))
        .set(owner.auth)
        .send(body)
        .expect(400);
    }
    await ctx
      .http()
      .post(api(`/businesses/${id}/documents`))
      .set(owner.auth)
      .send(doc({ issuedAt: '2026-05-01', expiresAt: '2026-01-01' }))
      .expect(422);
    await ctx
      .http()
      .post(api(`/businesses/${id}/documents`))
      .set(member.auth)
      .send(doc())
      .expect(403);
    await ctx
      .http()
      .post(api(`/businesses/${id}/documents`))
      .set(outsider.auth)
      .send(doc())
      .expect(404);
    await ctx
      .http()
      .get(api(`/businesses/${id}/documents`))
      .set(outsider.auth)
      .expect(404);
    await ctx
      .http()
      .get(api(`/businesses/${id}/documents`))
      .set(member.auth)
      .expect(200);
  });
});

describe('submission', () => {
  it('requires a profile and a document, then moves to PENDING_REVIEW without verifying', async () => {
    const owner = await newCustomer(ctx, 'subowner');
    const { id } = await createBusiness(ctx, owner, { businessType: 'SUPPLIER', country: 'PK' });

    const incomplete = await ctx
      .http()
      .post(api(`/businesses/${id}/verification/submit`))
      .set(owner.auth)
      .expect(422);
    expect(incomplete.body.error.details.missing).toEqual([
      'supplier profile',
      'at least one business document',
    ]);

    await ctx
      .http()
      .post(api('/suppliers/profile'))
      .set(owner.auth)
      .send({ businessId: id })
      .expect(201);
    await ctx
      .http()
      .post(api(`/businesses/${id}/documents`))
      .set(owner.auth)
      .send(doc())
      .expect(201);

    const submitted = await ctx
      .http()
      .post(api(`/businesses/${id}/verification/submit`))
      .set(owner.auth)
      .expect(200);
    expect(submitted.body.data).toMatchObject({
      businessId: id,
      verificationStatus: 'PENDING_REVIEW',
      rejectionReason: null,
    });
    expect(submitted.body.data.submittedAt).not.toBeNull();
    expect(submitted.body.data.documents).toHaveLength(1);
    // Never auto-verified, and resubmitting is refused while under review.
    await ctx
      .http()
      .post(api(`/businesses/${id}/verification/submit`))
      .set(owner.auth)
      .expect(409);
    expect(await auditActions(ctx, id)).toContain('verification.submitted');
  });

  it('is limited to owners/admins of that business', async () => {
    const { owner, id } = await readyBusiness('subperm');
    const member = await newCustomer(ctx, 'submember');
    const outsider = await newCustomer(ctx, 'suboutsider');
    await addMember(ctx, owner, id, member, 'MEMBER');

    await ctx
      .http()
      .post(api(`/businesses/${id}/verification/submit`))
      .set(member.auth)
      .expect(403);
    await ctx
      .http()
      .post(api(`/businesses/${id}/verification/submit`))
      .set(outsider.auth)
      .expect(404);
    await ctx
      .http()
      .get(api(`/businesses/${id}/verification`))
      .set(outsider.auth)
      .expect(404);
    await ctx
      .http()
      .get(api(`/businesses/${id}/verification`))
      .set(member.auth)
      .expect(200);
    expect((await ctx.prisma.business.findUniqueOrThrow({ where: { id } })).status).toBe(
      'NOT_SUBMITTED',
    );
  });
});

describe('administrator review', () => {
  it('rejects everyone who is not an administrator (customers and read-only staff)', async () => {
    const { owner, id, documentId } = await readyBusiness('adminguard');
    await ctx
      .http()
      .post(api(`/businesses/${id}/verification/submit`))
      .set(owner.auth)
      .expect(200);
    const support = await newSupport(ctx, 'guardsupport');

    const targets = [
      ['get', '/admin/verification/queue'],
      ['post', `/admin/verification/businesses/${id}/approve`],
      ['post', `/admin/verification/businesses/${id}/reject`],
      ['post', `/admin/verification/businesses/${id}/start-review`],
      ['post', `/admin/verification/businesses/${id}/suspend`],
      ['post', `/admin/verification/documents/${documentId}/approve`],
    ] as const;
    for (const [method, path] of targets) {
      // The owner tries to approve their own business; support staff lack the verify permissions.
      for (const who of [owner, support]) {
        const agent = ctx.http();
        const res = await agent[method](api(path))
          .set(who.auth)
          .send({ reason: 'self-approval attempt' });
        expect(res.status, `${method} ${path}`).toBe(403);
      }
      await ctx.http()[method](api(path)).expect(401);
    }
    expect((await ctx.prisma.business.findUniqueOrThrow({ where: { id } })).status).toBe(
      'PENDING_REVIEW',
    );
  });

  it('walks the full approval flow and audits every decision', async () => {
    const { owner, id, documentId } = await readyBusiness('flowapprove');
    const admin = await newAdmin(ctx, 'flowadmin');
    await ctx
      .http()
      .post(api(`/businesses/${id}/verification/submit`))
      .set(owner.auth)
      .expect(200);

    const queue = await ctx
      .http()
      .get(api('/admin/verification/queue'))
      .set(admin.auth)
      .expect(200);
    const row = queue.body.data.find((r: { id: string }) => r.id === id);
    expect(row).toMatchObject({
      verificationStatus: 'PENDING_REVIEW',
      documentCount: 1,
      pendingDocumentCount: 1,
      businessType: 'SUPPLIER',
    });

    const base = `/admin/verification/businesses/${id}`;
    // Cannot approve before anyone looked at it, or before a document is approved.
    await ctx
      .http()
      .post(api(`${base}/approve`))
      .set(admin.auth)
      .expect(422);
    const review = await ctx
      .http()
      .post(api(`${base}/start-review`))
      .set(admin.auth)
      .expect(200);
    expect(review.body.data.verificationStatus).toBe('UNDER_REVIEW');
    await ctx
      .http()
      .post(api(`${base}/start-review`))
      .set(admin.auth)
      .expect(409);
    await ctx
      .http()
      .post(api(`${base}/approve`))
      .set(admin.auth)
      .expect(422);

    const approvedDoc = await ctx
      .http()
      .post(api(`/admin/verification/documents/${documentId}/approve`))
      .set(admin.auth)
      .expect(200);
    expect(approvedDoc.body.data).toMatchObject({
      verificationStatus: 'APPROVED',
      rejectionReason: null,
    });
    expect(approvedDoc.body.data.reviewedAt).not.toBeNull();
    await ctx
      .http()
      .post(api(`/admin/verification/documents/${documentId}/approve`))
      .set(admin.auth)
      .expect(409); // already decided

    const approved = await ctx
      .http()
      .post(api(`${base}/approve`))
      .set(admin.auth)
      .expect(200);
    expect(approved.body.data).toMatchObject({
      verificationStatus: 'VERIFIED',
      rejectionReason: null,
    });
    expect(approved.body.data.reviewedAt).not.toBeNull();
    const stored = await ctx.prisma.business.findUniqueOrThrow({ where: { id } });
    expect(stored.reviewedById).toBe(admin.id);

    // Compared as a set: entries written within the same millisecond have no defined relative order.
    expect((await auditActions(ctx, id)).sort()).toEqual(
      [
        'business.created',
        'supplier_profile.created',
        'business.document_registered',
        'verification.submitted',
        'verification.review_started',
        'verification.document_approved',
        'verification.approved',
      ].sort(),
    );
    const entry = await ctx.prisma.auditLog.findFirstOrThrow({
      where: { businessId: id, action: 'verification.approved' },
    });
    expect(entry).toMatchObject({ actorId: admin.id, entityType: 'Business', entityId: id });
    expect(entry.metadata).toMatchObject({ from: 'UNDER_REVIEW', to: 'VERIFIED' });

    // The owner sees the outcome; verified businesses are out of the default queue.
    const mine = await ctx
      .http()
      .get(api(`/businesses/${id}`))
      .set(owner.auth);
    expect(mine.body.data.verificationStatus).toBe('VERIFIED');
    const after = await ctx.http().get(api('/admin/verification/queue')).set(admin.auth);
    expect(after.body.data.some((r: { id: string }) => r.id === id)).toBe(false);
  });

  it('rejects with a mandatory reason, lets the owner fix and resubmit, and audits both', async () => {
    const { owner, id, documentId } = await readyBusiness('flowreject');
    const admin = await newAdmin(ctx, 'rejectadmin');
    await ctx
      .http()
      .post(api(`/businesses/${id}/verification/submit`))
      .set(owner.auth)
      .expect(200);
    const base = `/admin/verification/businesses/${id}`;

    await ctx
      .http()
      .post(api(`${base}/reject`))
      .set(admin.auth)
      .send({})
      .expect(400);
    await ctx
      .http()
      .post(api(`${base}/reject`))
      .set(admin.auth)
      .send({ reason: 'no' })
      .expect(400);
    const docRejected = await ctx
      .http()
      .post(api(`/admin/verification/documents/${documentId}/reject`))
      .set(admin.auth)
      .send({ reason: 'Registration certificate is unreadable' })
      .expect(200);
    expect(docRejected.body.data).toMatchObject({
      verificationStatus: 'REJECTED',
      rejectionReason: 'Registration certificate is unreadable',
    });

    const rejected = await ctx
      .http()
      .post(api(`${base}/reject`))
      .set(admin.auth)
      .send({ reason: 'Documents could not be verified' })
      .expect(200);
    expect(rejected.body.data).toMatchObject({
      verificationStatus: 'REJECTED',
      rejectionReason: 'Documents could not be verified',
    });
    const seenByOwner = await ctx
      .http()
      .get(api(`/businesses/${id}`))
      .set(owner.auth);
    expect(seenByOwner.body.data).toMatchObject({
      verificationStatus: 'REJECTED',
      rejectionReason: 'Documents could not be verified',
    });

    // Fix and resubmit: the reason is cleared and the cycle starts again.
    await ctx
      .http()
      .post(api(`/businesses/${id}/documents`))
      .set(owner.auth)
      .send(doc({ fileName: 'registration-v2.pdf' }))
      .expect(201);
    const again = await ctx
      .http()
      .post(api(`/businesses/${id}/verification/submit`))
      .set(owner.auth)
      .expect(200);
    expect(again.body.data).toMatchObject({
      verificationStatus: 'PENDING_REVIEW',
      rejectionReason: null,
    });

    const actions = await auditActions(ctx, id);
    expect(actions.filter((a) => a === 'verification.submitted')).toHaveLength(2);
    expect(actions).toEqual(
      expect.arrayContaining(['verification.rejected', 'verification.document_rejected']),
    );
    const entry = await ctx.prisma.auditLog.findFirstOrThrow({
      where: { businessId: id, action: 'verification.rejected' },
    });
    expect(entry.metadata).toMatchObject({ reason: 'Documents could not be verified' });
  });

  it('suspends verified businesses (reason required) and sends them back through review', async () => {
    const { owner, id, documentId } = await readyBusiness('flowsuspend');
    const admin = await newAdmin(ctx, 'suspendadmin');
    const base = `/admin/verification/businesses/${id}`;
    await ctx
      .http()
      .post(api(`${base}/suspend`))
      .set(admin.auth)
      .send({ reason: 'Not verified yet' })
      .expect(409);
    await ctx
      .http()
      .post(api(`/businesses/${id}/verification/submit`))
      .set(owner.auth)
      .expect(200);
    await ctx
      .http()
      .post(api(`/admin/verification/documents/${documentId}/approve`))
      .set(admin.auth)
      .expect(200);
    await ctx
      .http()
      .post(api(`${base}/approve`))
      .set(admin.auth)
      .expect(200); // straight from PENDING_REVIEW

    await ctx
      .http()
      .post(api(`${base}/suspend`))
      .set(admin.auth)
      .send({})
      .expect(400);
    const suspended = await ctx
      .http()
      .post(api(`${base}/suspend`))
      .set(admin.auth)
      .send({ reason: 'Complaint under investigation' })
      .expect(200);
    expect(suspended.body.data).toMatchObject({
      verificationStatus: 'SUSPENDED',
      rejectionReason: 'Complaint under investigation',
    });
    await ctx
      .http()
      .post(api(`/businesses/${id}/documents`))
      .set(owner.auth)
      .send(doc())
      .expect(409);
    expect(
      (
        await ctx
          .http()
          .post(api(`${base}/start-review`))
          .set(admin.auth)
          .expect(200)
      ).body.data.verificationStatus,
    ).toBe('UNDER_REVIEW');
    expect(await auditActions(ctx, id)).toEqual(
      expect.arrayContaining(['verification.suspended', 'verification.review_started']),
    );
  });

  it('returns 404 for unknown businesses/documents and 400 for malformed ids', async () => {
    const admin = await newAdmin(ctx, 'unknownadmin');
    const ghost = '0197d0b8-0000-7000-8000-000000000000';
    await ctx
      .http()
      .post(api(`/admin/verification/businesses/${ghost}/approve`))
      .set(admin.auth)
      .expect(404);
    await ctx
      .http()
      .post(api(`/admin/verification/documents/${ghost}/approve`))
      .set(admin.auth)
      .expect(404);
    await ctx
      .http()
      .post(api('/admin/verification/businesses/nope/approve'))
      .set(admin.auth)
      .expect(400);
  });
});
