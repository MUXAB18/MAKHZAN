'use server';

import { toUserError } from '@makhzan/api-client';
import {
  adminCancelOrderSchema,
  announcementSchema,
  setUserRoleSchema,
  setUserStatusSchema,
} from '@makhzan/validators';
import { revalidatePath } from 'next/cache';
import { getApi } from '@/lib/api';
import { failure, zodFieldErrors, type ActionResult } from './result';

/** Runs one staff operation: never throws, never leaks raw server text, refreshes the pages it touches. */
async function run(paths: string[], call: () => Promise<string | void>): Promise<ActionResult> {
  try {
    const message = await call();
    for (const p of paths) revalidatePath(p);
    return { ok: true, message: message ?? 'Done.' };
  } catch (error) {
    if (error instanceof Error && 'digest' in error) throw error;
    const friendly = toUserError(error);
    return failure(friendly.message, { kind: friendly.kind, fieldErrors: friendly.fieldErrors });
  }
}

const text = (f: FormData, key: string) => {
  const v = f.get(key);
  return typeof v === 'string' ? v.trim() : '';
};

const invalid = (issues: { path: PropertyKey[]; message: string }[]) =>
  failure('Check the details.', { fieldErrors: zodFieldErrors(issues) });

// ───────────────────────────── Users ─────────────────────────────

export async function setUserStatusAction(_prev: ActionResult | null, f: FormData): Promise<ActionResult> {
  const id = text(f, 'id');
  const parsed = setUserStatusSchema.safeParse({
    status: text(f, 'status'),
    reason: text(f, 'reason') || undefined,
  });
  if (!id || !parsed.success) return invalid(parsed.success ? [] : parsed.error.issues);
  return run(['/users', `/users/${id}`, '/'], async () => {
    await (await getApi()).admin.setUserStatus(id, parsed.data);
    return parsed.data.status === 'ACTIVE' ? 'Account reactivated.' : 'Account updated.';
  });
}

export async function setUserRoleAction(_prev: ActionResult | null, f: FormData): Promise<ActionResult> {
  const id = text(f, 'id');
  const parsed = setUserRoleSchema.safeParse({ role: text(f, 'role'), action: text(f, 'action') });
  if (!id || !parsed.success) return invalid(parsed.success ? [] : parsed.error.issues);
  return run(['/users', `/users/${id}`], async () => {
    await (await getApi()).admin.setUserRole(id, parsed.data);
    return parsed.data.action === 'grant' ? 'Role granted.' : 'Role revoked.';
  });
}

// ───────────────────────────── Verification ─────────────────────────────

const VERIFY_PATHS = ['/verification', '/businesses', '/documents', '/'];

export async function businessReviewAction(_prev: ActionResult | null, f: FormData): Promise<ActionResult> {
  const id = text(f, 'id');
  const op = text(f, 'op');
  const reason = text(f, 'reason');
  if (!id) return failure('Missing business.');
  if ((op === 'reject' || op === 'suspend') && reason.length < 3) {
    return failure('Give a reason (at least 3 characters).', { fieldErrors: { reason: 'Required' } });
  }
  return run(VERIFY_PATHS, async () => {
    const v = (await getApi()).verification;
    if (op === 'start') await v.startReview(id);
    else if (op === 'approve') await v.approve(id);
    else if (op === 'reject') await v.reject(id, reason);
    else if (op === 'suspend') await v.suspend(id, reason);
    else throw new Error('Unknown operation');
    return { start: 'Review started.', approve: 'Business verified.', reject: 'Business rejected.', suspend: 'Business suspended.' }[op];
  });
}

export async function documentReviewAction(_prev: ActionResult | null, f: FormData): Promise<ActionResult> {
  const id = text(f, 'id');
  const op = text(f, 'op');
  const reason = text(f, 'reason');
  if (!id) return failure('Missing document.');
  if (op === 'reject' && reason.length < 3) {
    return failure('Give a reason (at least 3 characters).', { fieldErrors: { reason: 'Required' } });
  }
  return run(VERIFY_PATHS, async () => {
    const v = (await getApi()).verification;
    if (op === 'approve') await v.approveDocument(id);
    else if (op === 'reject') await v.rejectDocument(id, reason);
    else throw new Error('Unknown operation');
    return op === 'approve' ? 'Document approved.' : 'Document rejected.';
  });
}

// ───────────────────────────── Marketplace ─────────────────────────────

export async function productStatusAction(_prev: ActionResult | null, f: FormData): Promise<ActionResult> {
  const id = text(f, 'id');
  const isActive = text(f, 'isActive') === 'true';
  const reason = text(f, 'reason');
  if (!id) return failure('Missing product.');
  return run(['/products', '/'], async () => {
    await (await getApi()).admin.setProductStatus(id, { isActive, reason: reason || undefined });
    return isActive ? 'Listing restored.' : 'Listing hidden from buyers.';
  });
}

export async function cancelOrderAction(_prev: ActionResult | null, f: FormData): Promise<ActionResult> {
  const id = text(f, 'id');
  const parsed = adminCancelOrderSchema.safeParse({ reason: text(f, 'reason') });
  if (!id || !parsed.success) return invalid(parsed.success ? [] : parsed.error.issues);
  return run(['/orders', '/'], async () => {
    await (await getApi()).admin.cancelOrder(id, parsed.data);
    return 'Order cancelled. Both parties were notified.';
  });
}

export async function announceAction(_prev: ActionResult | null, f: FormData): Promise<ActionResult> {
  const parsed = announcementSchema.safeParse({
    title: text(f, 'title'),
    body: text(f, 'body'),
    audience: text(f, 'audience'),
    href: text(f, 'href') || undefined,
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  return run(['/announcements'], async () => {
    const r = await (await getApi()).admin.announce(parsed.data);
    return `Sent to ${r.recipients} ${r.recipients === 1 ? 'person' : 'people'}.`;
  });
}
