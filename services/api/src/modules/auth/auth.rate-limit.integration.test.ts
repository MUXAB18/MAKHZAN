import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestContext } from '../../test/test-app.js';

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestApp({ env: { RATE_LIMIT_ENABLED: 'true' } });
});
afterAll(async () => {
  await ctx.cleanup();
});

describe('rate limiting', () => {
  it('throttles login after 10 attempts per minute with a standard 429 envelope', async () => {
    const statuses: number[] = [];
    let last: { body: unknown; headers: Record<string, string> } | undefined;
    for (let i = 0; i < 12; i++) {
      const res = await ctx
        .http()
        .post('/api/v1/auth/login')
        .send({ email: ctx.email('rl'), password: 'whatever-1', clientType: 'WEB' });
      statuses.push(res.status);
      last = res;
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
    expect(last?.body).toMatchObject({ success: false, error: { code: 'TOO_MANY_REQUESTS' } });
    expect(Number(last?.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('throttles registration (5/min) and password-reset requests (3/min) independently', async () => {
    const reg: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await ctx
        .http()
        .post('/api/v1/auth/register')
        .send({ email: 'bad', password: 'x', fullName: '' });
      reg.push(res.status);
    }
    expect(reg).toEqual([400, 400, 400, 400, 400, 429]);

    const forgot: number[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await ctx
        .http()
        .post('/api/v1/auth/forgot-password')
        .send({ email: ctx.email('rl-forgot') });
      forgot.push(res.status);
    }
    expect(forgot).toEqual([202, 202, 202, 429]);
  });
});
