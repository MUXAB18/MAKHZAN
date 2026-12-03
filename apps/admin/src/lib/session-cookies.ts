import type { AuthTokens } from '@makhzan/shared';

/** Cookie names are app-specific: cookies are shared across ports on localhost. */
export const ACCESS_COOKIE = 'mk_admin_at';
export const REFRESH_COOKIE = 'mk_admin_rt';
export const CLIENT_TYPE = 'ADMIN' as const;

export interface CookieSpec {
  name: string;
  value: string;
  options: {
    httpOnly: true;
    sameSite: 'lax';
    secure: boolean;
    path: '/';
    maxAge: number;
  };
}

const base = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
} as const;

/** The two session cookies for a token pair. The access cookie expires slightly before its token. */
export function sessionCookies(tokens: AuthTokens): CookieSpec[] {
  const refreshSeconds = Math.max(
    60,
    Math.floor((new Date(tokens.refreshTokenExpiresAt).getTime() - Date.now()) / 1000),
  );
  return [
    {
      name: ACCESS_COOKIE,
      value: tokens.accessToken,
      options: { ...base, maxAge: Math.max(1, tokens.expiresIn - 30) },
    },
    {
      name: REFRESH_COOKIE,
      value: tokens.refreshToken,
      options: { ...base, maxAge: refreshSeconds },
    },
  ];
}
