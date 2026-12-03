import type { UserErrorKind } from '@makhzan/api-client';

/** What every server action returns to its form: never throws, never carries raw server text. */
export type ActionResult =
  | { ok: true; message?: string; redirectTo?: string }
  | { ok: false; error?: string; kind?: UserErrorKind; fieldErrors?: Record<string, string> };

export const failure = (
  error: string,
  extra: Omit<Extract<ActionResult, { ok: false }>, 'ok' | 'error'> = {},
): ActionResult => ({ ok: false, error, ...extra });

/** Flattens a ZodError into `{ field: firstMessage }`. */
export function zodFieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) out[issue.path.join('.') || '_form'] ??= issue.message;
  return out;
}
