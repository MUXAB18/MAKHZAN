import type { AuthTokens } from '@makhzan/shared';
import { cookies } from 'next/headers';
import { ACCESS_COOKIE, REFRESH_COOKIE, sessionCookies } from './session-cookies';

export async function setSessionCookies(tokens: AuthTokens): Promise<void> {
  const store = await cookies();
  for (const { name, value, options } of sessionCookies(tokens)) store.set(name, value, options);
}

export async function clearSessionCookies(): Promise<void> {
  const store = await cookies();
  store.delete(ACCESS_COOKIE);
  store.delete(REFRESH_COOKIE);
}

export async function readSession(): Promise<{ accessToken?: string; refreshToken?: string }> {
  const store = await cookies();
  return {
    accessToken: store.get(ACCESS_COOKIE)?.value,
    refreshToken: store.get(REFRESH_COOKIE)?.value,
  };
}
