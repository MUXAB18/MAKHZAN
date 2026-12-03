import { describe, expect, it, vi } from 'vitest';
import {
  SessionManager,
  toUserError,
  ApiError,
  NetworkError,
  type SessionStorage,
  type StoredSession,
} from './index';

const BASE = 'http://api.test';
const envelope = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { 'content-type': 'application/json' },
  });
const failure = (status: number, code: string, message = 'x') =>
  new Response(JSON.stringify({ success: false, error: { code, message } }), { status });

const user = { id: 'u1', email: 'a@b.co', fullName: 'A', roles: [], permissions: [] };
const tokens = (n: number, expiresIn = 900) => ({
  accessToken: `access-${n}`,
  tokenType: 'Bearer',
  expiresIn,
  refreshToken: `refresh-${n}`,
  refreshTokenExpiresAt: new Date(10_000_000 + 30 * 86_400_000).toISOString(),
});

function memoryStorage(initial: StoredSession | null = null) {
  let value = initial;
  const storage: SessionStorage & { value: () => StoredSession | null } = {
    load: async () => value,
    save: async (s) => void (value = s),
    clear: async () => void (value = null),
    value: () => value,
  };
  return storage;
}

function setup(
  handler: (url: string, init: RequestInit) => Response | Promise<Response>,
  stored: StoredSession | null = null,
) {
  const calls: { path: string; method: string; auth?: string; body?: string }[] = [];
  const fetchMock = vi.fn(async (url: string | URL | Request, init: RequestInit = {}) => {
    const u = String(url).replace(`${BASE}/api/v1`, '');
    calls.push({
      path: u,
      method: String(init.method),
      auth: (init.headers as Record<string, string>)?.Authorization,
      body: init.body as string,
    });
    return handler(u, init);
  });
  const storage = memoryStorage(stored);
  let now = 10_000_000;
  const signedOut: string[] = [];
  const manager = new SessionManager({
    baseUrl: BASE,
    clientType: 'MOBILE',
    storage,
    fetch: fetchMock as unknown as typeof fetch,
    now: () => now,
    onSignedOut: (r) => signedOut.push(r),
  });
  return { manager, storage, calls, signedOut, advance: (ms: number) => (now += ms) };
}

const stored = (n = 1, accessInMs = 900_000): StoredSession => ({
  accessToken: `access-${n}`,
  accessTokenExpiresAt: 10_000_000 + accessInMs,
  refreshToken: `refresh-${n}`,
  refreshTokenExpiresAt: 10_000_000 + 30 * 86_400_000,
});

describe('SessionManager sign-in / sign-out', () => {
  it('signs in with its client type, persists the tokens and exposes an authenticated client', async () => {
    const { manager, storage, calls } = setup((path) =>
      path === '/auth/login' ? envelope({ user, tokens: tokens(1) }) : envelope(user),
    );
    await expect(manager.signIn('a@b.co', 'pw')).resolves.toMatchObject({ id: 'u1' });
    expect(JSON.parse(calls[0]?.body ?? '{}')).toEqual({
      email: 'a@b.co',
      password: 'pw',
      clientType: 'MOBILE',
    });
    expect(storage.value()).toMatchObject({ accessToken: 'access-1', refreshToken: 'refresh-1' });
    await manager.client.auth.me();
    expect(calls.at(-1)?.auth).toBe('Bearer access-1');
  });

  it('does not persist anything when sign-in fails (invalid credentials, unverified, suspended)', async () => {
    for (const [status, code] of [
      [401, 'INVALID_CREDENTIALS'],
      [403, 'EMAIL_NOT_VERIFIED'],
      [403, 'ACCOUNT_SUSPENDED'],
    ] as const) {
      const { manager, storage } = setup(() => failure(status, code));
      const error = await manager.signIn('a@b.co', 'bad').catch((e) => e);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe(code);
      expect(storage.value()).toBeNull();
      expect(manager.isSignedIn).toBe(false);
    }
  });

  it('wipes the session locally even when the logout request fails', async () => {
    const { manager, storage, signedOut } = setup(
      (path) => (path === '/auth/logout' ? failure(500, 'INTERNAL_ERROR') : envelope(user)),
      stored(),
    );
    await manager.restore();
    await manager.signOut();
    expect(storage.value()).toBeNull();
    expect(manager.isSignedIn).toBe(false);
    expect(signedOut).toEqual(['user']);
  });
});

describe('SessionManager restore and refresh', () => {
  it('restores a stored session and returns the user', async () => {
    const { manager } = setup(() => envelope(user), stored());
    await expect(manager.restore()).resolves.toMatchObject({ id: 'u1' });
    expect(manager.isSignedIn).toBe(true);
  });

  it('returns null without calling the API when nothing is stored or the refresh token expired', async () => {
    const empty = setup(() => envelope(user));
    await expect(empty.manager.restore()).resolves.toBeNull();
    expect(empty.calls).toHaveLength(0);

    const old = setup(() => envelope(user), { ...stored(), refreshTokenExpiresAt: 1 });
    await expect(old.manager.restore()).resolves.toBeNull();
    expect(old.storage.value()).toBeNull();
    expect(old.calls).toHaveLength(0);
  });

  it('refreshes proactively when the access token is about to expire, and persists the rotated pair', async () => {
    const { manager, storage, calls } = setup(
      (path) => (path === '/auth/refresh' ? envelope({ tokens: tokens(2) }) : envelope(user)),
      stored(1, 10_000), // expires in 10 s: inside the 30 s skew
    );
    await manager.restore();
    expect(calls.map((c) => c.path)).toEqual(['/auth/refresh', '/auth/me']);
    expect(JSON.parse(calls[0]?.body ?? '{}')).toEqual({ refreshToken: 'refresh-1' });
    expect(calls[1]?.auth).toBe('Bearer access-2');
    expect(storage.value()).toMatchObject({ accessToken: 'access-2', refreshToken: 'refresh-2' });
  });

  it('shares one refresh between concurrent requests (refresh tokens are single-use)', async () => {
    const { manager, calls, advance } = setup(
      async (path) => {
        if (path === '/auth/refresh') {
          await new Promise((r) => setTimeout(r, 20));
          return envelope({ tokens: tokens(2) });
        }
        return envelope(user);
      },
      stored(1, 900_000),
    );
    await manager.restore();
    advance(900_000); // access token now expired
    await Promise.all([
      manager.client.auth.me(),
      manager.client.auth.me(),
      manager.client.auth.me(),
    ]);
    expect(calls.filter((c) => c.path === '/auth/refresh')).toHaveLength(1);
  });

  it('ends the session when the server revoked it (401 on /auth/me then rejected refresh)', async () => {
    const { manager, storage, signedOut } = setup(
      (path) =>
        path === '/auth/refresh'
          ? failure(401, 'REFRESH_TOKEN_INVALID')
          : failure(401, 'ACCESS_TOKEN_INVALID'),
      stored(),
    );
    await expect(manager.restore()).resolves.toBeNull();
    expect(storage.value()).toBeNull();
    expect(signedOut).toEqual(['expired']);
  });

  it('ends the session as revoked when refresh is refused with 403 (suspended account)', async () => {
    const { manager, signedOut } = setup(
      (path) => (path === '/auth/refresh' ? failure(403, 'ACCOUNT_SUSPENDED') : envelope(user)),
      stored(1, 1_000),
    );
    await manager.restore().catch(() => null);
    expect(signedOut).toContain('revoked');
    expect(manager.isSignedIn).toBe(false);
  });

  it('keeps the session when the network is down during restore or refresh', async () => {
    const { manager, storage, signedOut } = setup(() => {
      throw new TypeError('network down');
    }, stored());
    await expect(manager.restore()).rejects.toBeInstanceOf(NetworkError);
    expect(manager.isSignedIn).toBe(true);
    expect(storage.value()).not.toBeNull();
    expect(signedOut).toEqual([]);
  });
});

describe('toUserError', () => {
  const api = (status: number, code: string, message = 'server text', details?: unknown) =>
    new ApiError(status, { code, message, details } as never);

  it('maps known codes to friendly kinds', () => {
    expect(toUserError(api(401, 'INVALID_CREDENTIALS'))).toMatchObject({
      kind: 'credentials',
      message: 'Incorrect email or password.',
    });
    expect(toUserError(api(403, 'EMAIL_NOT_VERIFIED')).kind).toBe('unverified');
    expect(toUserError(api(403, 'ACCOUNT_SUSPENDED')).kind).toBe('suspended');
    expect(toUserError(api(401, 'REFRESH_TOKEN_INVALID')).kind).toBe('session-expired');
    expect(toUserError(api(409, 'EMAIL_ALREADY_REGISTERED')).kind).toBe('conflict');
    expect(toUserError(api(429, 'TOO_MANY_REQUESTS')).kind).toBe('rate-limited');
    expect(toUserError(new NetworkError()).kind).toBe('offline');
  });

  it('never leaks server internals for 5xx or unknown errors', () => {
    const leaked = 'PrismaClientKnownRequestError at /srv/api/dist/main.js:42 password=hunter2';
    expect(toUserError(api(500, 'INTERNAL_ERROR', leaked)).message).not.toContain('Prisma');
    expect(toUserError(new Error(leaked)).message).not.toContain('hunter2');
    expect(toUserError('boom').kind).toBe('unknown');
  });

  it('extracts field errors from validation failures', () => {
    const error = api(400, 'VALIDATION_FAILED', 'x', [{ path: 'email', message: 'Invalid email' }]);
    expect(toUserError(error)).toMatchObject({
      kind: 'validation',
      fieldErrors: { email: 'Invalid email' },
    });
  });
});
