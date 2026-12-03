import { ApiError } from '@makhzan/api-client';
import type { AuthUser } from '@makhzan/shared';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { getApi } from './api';
import { readSession } from './session';
import { isStaff } from './staff';

const isAuthFailure = (error: unknown) =>
  error instanceof ApiError && (error.status === 401 || error.status === 403);

/**
 * The signed-in user as the API sees them right now (roles and permissions are re-read from the
 * database on every call, so revocations and demotions apply immediately). Null when there is no
 * valid session. Network failures still throw.
 */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const { accessToken } = await readSession();
  if (!accessToken) return null;
  try {
    return await (await getApi()).auth.me();
  } catch (error) {
    if (isAuthFailure(error)) return null;
    throw error;
  }
});

/** Server-side gate for every admin page: a valid session AND a staff account. Never a client check. */
export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?reason=expired');
  if (!isStaff(user)) redirect('/login?reason=forbidden');
  return user;
}
