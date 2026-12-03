// @vitest-environment node
import { ApiError, NetworkError } from '@makhzan/api-client';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const refresh = vi.fn();
vi.mock('@makhzan/api-client', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    ApiClient: class {
      auth = { refresh };
    },
  };
});

import { proxy } from './proxy';

const request = (path: string, cookies: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3001${path}`, {
    headers: {
      cookie: Object.entries(cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join('; '),
    },
  });

const tokens = {
  accessToken: 'new-access',
  tokenType: 'Bearer',
  expiresIn: 900,
  refreshToken: 'new-refresh',
  refreshTokenExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
};
const location = (res: Response) => res.headers.get('location');

afterEach(() => refresh.mockReset());

describe('admin proxy (session handling)', () => {
  it('sends anonymous visitors of protected pages to /login without a notice', async () => {
    const res = await proxy(request('/users'));
    expect(res.status).toBe(307);
    expect(location(res)).toBe('http://localhost:3001/login');
  });

  it('lets the sign-in and password-reset pages through anonymously', async () => {
    for (const path of ['/login', '/forgot-password', '/reset-password?token=x']) {
      expect((await proxy(request(path))).headers.get('location')).toBeNull();
    }
  });

  it('lets a valid access cookie through untouched', async () => {
    const res = await proxy(request('/', { mk_admin_at: 'a', mk_admin_rt: 'r' }));
    expect(res.headers.get('location')).toBeNull();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('silently refreshes when only the refresh cookie is left (expired access token)', async () => {
    refresh.mockResolvedValue({ tokens });
    const res = await proxy(request('/users', { mk_admin_rt: 'old-refresh' }));
    expect(refresh).toHaveBeenCalledWith('old-refresh');
    expect(res.headers.get('location')).toBeNull();
    const setCookie = res.headers.getSetCookie().join('\n');
    expect(setCookie).toContain('mk_admin_at=new-access');
    expect(setCookie).toContain('mk_admin_rt=new-refresh');
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=lax/i);
  });

  it('ends the session with a notice when the refresh token was revoked or expired', async () => {
    refresh.mockRejectedValue(
      new ApiError(401, { code: 'REFRESH_TOKEN_INVALID', message: 'x' } as never),
    );
    const res = await proxy(request('/users', { mk_admin_rt: 'revoked' }));
    expect(location(res)).toBe('http://localhost:3001/login?reason=expired');
    const cleared = res.headers.getSetCookie().join('\n');
    expect(cleared).toMatch(/mk_admin_rt=;/);
    expect(cleared).toMatch(/mk_admin_at=;/);
  });

  it('keeps the cookies when the API is merely unreachable during refresh', async () => {
    refresh.mockRejectedValue(new NetworkError());
    const res = await proxy(request('/users', { mk_admin_rt: 'r' }));
    expect(location(res)).toBeNull();
    expect(res.headers.getSetCookie()).toEqual([]);
  });
});
