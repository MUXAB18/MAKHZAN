import { describe, expect, it, vi } from 'vitest';
import {
  AbortedError,
  ApiClient,
  ApiError,
  InvalidResponseError,
  NetworkError,
  TimeoutError,
  buildQueryString,
} from './index';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const ok = <T>(data: T, meta?: unknown) => json({ success: true, data, ...(meta ? { meta } : {}) });

function makeClient(
  handler: (url: string, init: RequestInit) => Promise<Response> | Response,
  extra = {},
) {
  const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) =>
    handler(String(url), init ?? {}),
  );
  const client = new ApiClient({
    baseUrl: 'http://api.test/',
    fetch: fetchMock as unknown as typeof fetch,
    ...extra,
  });
  return { client, fetchMock };
}

describe('ApiClient', () => {
  it('prefixes the API path, unwraps data and sends Accept', async () => {
    const { client, fetchMock } = makeClient(() => ok({ status: 'ok' }));
    await expect(client.get('/health')).resolves.toEqual({ status: 'ok' });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api.test/api/v1/health');
    expect((init.headers as Record<string, string>).Accept).toBe('application/json');
  });

  it('serializes query params, skipping null/undefined and repeating arrays', () => {
    expect(
      buildQueryString({ page: 2, q: 'a b', skip: undefined, none: null, tag: ['x', 'y'] }),
    ).toBe('?page=2&q=a+b&tag=x&tag=y');
    expect(buildQueryString({})).toBe('');
  });

  it('sends JSON bodies with a content type', async () => {
    const { client, fetchMock } = makeClient(() => ok({ id: '1' }));
    await client.post('/things', { name: 'x' });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"name":"x"}');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('attaches the bearer token from the token provider', async () => {
    const { client, fetchMock } = makeClient(() => ok(1), {
      tokenProvider: { getAccessToken: async () => 'abc123' },
    });
    await client.get('/x');
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc123');
  });

  it('omits Authorization when there is no token', async () => {
    const { client, fetchMock } = makeClient(() => ok(1), {
      tokenProvider: { getAccessToken: () => null },
    });
    await client.get('/x');
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it('throws ApiError with server code/details and calls onUnauthorized on 401', async () => {
    const onUnauthorized = vi.fn();
    const { client } = makeClient(
      () =>
        json(
          {
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'nope' },
            path: '/x',
            timestamp: 't',
          },
          401,
        ),
      { tokenProvider: { getAccessToken: () => 't', onUnauthorized } },
    );
    const error = await client.get('/x').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, code: 'UNAUTHORIZED', isUnauthorized: true });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('exposes validation details', async () => {
    const { client } = makeClient(() =>
      json(
        {
          success: false,
          error: { code: 'VALIDATION_FAILED', message: 'bad', details: [{ path: 'page' }] },
          path: '/',
          timestamp: 't',
        },
        400,
      ),
    );
    const error = (await client.get('/x').catch((e: unknown) => e)) as ApiError;
    expect(error.isValidationError).toBe(true);
    expect(error.details).toEqual([{ path: 'page' }]);
  });

  it('returns pagination metadata from getPage', async () => {
    const meta = { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 };
    const { client } = makeClient(() => ok([{ id: 'a' }], meta));
    await expect(client.getPage('/things')).resolves.toEqual({ items: [{ id: 'a' }], meta });
  });

  it('wraps connection failures in NetworkError', async () => {
    const { client } = makeClient(() => Promise.reject(new TypeError('fetch failed')));
    await expect(client.get('/x')).rejects.toBeInstanceOf(NetworkError);
  });

  it('times out slow requests', async () => {
    const { client } = makeClient(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
      { timeoutMs: 20 },
    );
    const error = await client.get('/slow').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TimeoutError);
    expect(error).toMatchObject({ code: 'TIMEOUT', timeoutMs: 20 });
  });

  it('distinguishes caller aborts from timeouts', async () => {
    const { client } = makeClient(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    );
    const controller = new AbortController();
    const pending = client.get('/slow', { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toBeInstanceOf(AbortedError);
  });

  it('rejects non-envelope responses', async () => {
    const { client } = makeClient(() => new Response('<html>502</html>', { status: 502 }));
    await expect(client.get('/x')).rejects.toBeInstanceOf(InvalidResponseError);
  });
});

describe('ApiClient.auth', () => {
  it('posts credentials to the right endpoints and returns the session', async () => {
    const session = { user: { id: 'u1' }, tokens: { accessToken: 'a', refreshToken: 'r' } };
    const { client, fetchMock } = makeClient(() => ok(session));
    await expect(
      client.auth.login({ email: 'a@b.co', password: 'pw', clientType: 'WEB' }),
    ).resolves.toEqual(session);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api.test/api/v1/auth/login');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"email":"a@b.co","password":"pw","clientType":"WEB"}');
  });

  it('sends the refresh token in the body and uses GET for /auth/me', async () => {
    const { client, fetchMock } = makeClient(() => ok({}));
    await client.auth.refresh('refresh-token-value');
    await client.auth.me();
    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
    expect(calls[0]?.[0]).toBe('http://api.test/api/v1/auth/refresh');
    expect(calls[0]?.[1].body).toBe('{"refreshToken":"refresh-token-value"}');
    expect(calls[1]?.[0]).toBe('http://api.test/api/v1/auth/me');
    expect(calls[1]?.[1].method).toBe('GET');
  });
});

describe('ApiClient business endpoints', () => {
  it('maps each method to its documented route and verb', async () => {
    const { client, fetchMock } = makeClient(() => ok({}));
    const id = 'b1';
    await client.businesses.create({ legalName: 'X', businessType: 'BUYER', country: 'AE' });
    await client.businesses.get(id);
    await client.businesses.update(id, { city: null });
    await client.businesses.inviteMember(id, { email: 'a@b.co' });
    await client.businesses.acceptInvitation(id);
    await client.businesses.updateMember(id, 'm1', { role: 'ADMIN' });
    await client.businesses.removeMember(id, 'm1');
    await client.businesses.submitForVerification(id);
    await client.buyers.get('b1');
    await client.suppliers.update({ certifications: [] });
    await client.verification.reject(id, 'bad documents');
    const calls = (fetchMock.mock.calls as unknown as [string, RequestInit][]).map(
      ([url, init]) => `${init.method} ${url.replace('http://api.test/api/v1', '')}`,
    );
    expect(calls).toEqual([
      'POST /businesses',
      'GET /businesses/b1',
      'PATCH /businesses/b1',
      'POST /businesses/b1/members/invite',
      'POST /businesses/b1/members/accept',
      'PATCH /businesses/b1/members/m1',
      'DELETE /businesses/b1/members/m1',
      'POST /businesses/b1/verification/submit',
      'GET /buyers/profile?businessId=b1',
      'PATCH /suppliers/profile',
      'POST /admin/verification/businesses/b1/reject',
    ]);
  });

  it('returns pages with metadata for listings', async () => {
    const meta = { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 };
    const { client, fetchMock } = makeClient(() => ok([{ id: 'b1' }], meta));
    const page = await client.businesses.list({ pageSize: 20, businessType: 'BUYER' });
    expect(page.meta).toEqual(meta);
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toContain('businessType=BUYER');
  });
});
