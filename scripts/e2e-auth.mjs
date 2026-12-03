#!/usr/bin/env node
// End-to-end check of the authentication contract against a RUNNING API and the real database.
//
//   pnpm build && RATE_LIMIT_ENABLED=false node services/api/dist/main.js   # login is throttled to 10/min otherwise
//   (needs the dev seed + `pnpm --filter @makhzan/api dev:passwords`)
//   node scripts/e2e-auth.mjs                           # in another  (API_URL defaults to http://localhost:4000)
//
// It drives the same SessionManager the mobile app uses (real HTTP, in-memory storage) and a
// throwaway account that it creates and deletes. LOCAL DEVELOPMENT ONLY: refuses non-local databases.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { ApiClient, ApiError, SessionManager } from '../packages/api-client/dist/index.js';

const requireFromDb = createRequire(new URL('../packages/database/package.json', import.meta.url));
const { Client } = requireFromDb('pg');
requireFromDb('dotenv').config({ path: new URL('../.env', import.meta.url).pathname, quiet: true });

const API_URL = process.env.API_URL ?? 'http://localhost:4000';
const DEV_PASSWORD = 'Makhzan-dev-2026'; // set by `pnpm --filter @makhzan/api dev:passwords`
const url = process.env.DATABASE_URL;
if (!url || !['localhost', '127.0.0.1', '::1'].includes(new URL(url).hostname)) {
  throw new Error('Refusing to run: DATABASE_URL must point at a local database');
}

const memoryStorage = () => {
  let value = null;
  return {
    load: async () => value,
    save: async (s) => void (value = s),
    clear: async () => void (value = null),
    peek: () => value,
  };
};
const manager = (clientType, extra = {}) => {
  const storage = memoryStorage();
  const ended = [];
  const m = new SessionManager({
    baseUrl: API_URL,
    clientType,
    storage,
    onSignedOut: (r) => ended.push(r),
    ...extra,
  });
  return { m, storage, ended };
};
const code = async (promise) => {
  try {
    await promise;
    return null;
  } catch (e) {
    return e instanceof ApiError ? `${e.status} ${e.code}` : `non-api: ${e}`;
  }
};

const results = [];
const check = async (name, fn) => {
  try {
    await fn();
    results.push(['PASS', name]);
  } catch (e) {
    results.push(['FAIL', name, e.message]);
  }
};

const db = new Client({ connectionString: url });
await db.connect();
const email = `e2e-auth-${Date.now()}@example.test`;
const password = 'e2e-correct-horse-9';

try {
  const anon = new ApiClient({ baseUrl: API_URL });

  await check('API is reachable', async () => assert.equal((await anon.health()).status, 'ok'));

  await check('admin signs in on the ADMIN client and has staff permissions', async () => {
    const { m } = manager('ADMIN');
    const user = await m.signIn('admin.dev@example.test', DEV_PASSWORD);
    assert.ok(user.roles.includes('ADMIN') && user.permissions.includes('business:verify'));
    assert.equal((await m.client.admin.overview()).users.total >= 1, true);
  });

  await check('invalid credentials are rejected without storing anything', async () => {
    const { m, storage } = manager('ADMIN');
    assert.equal(
      await code(m.signIn('admin.dev@example.test', 'wrong-password-1')),
      '401 INVALID_CREDENTIALS',
    );
    assert.equal(storage.peek(), null);
  });

  await check('customers cannot use the ADMIN client; staff cannot use MOBILE/WEB', async () => {
    assert.equal(
      await code(manager('ADMIN').m.signIn('buyer.dev@example.test', DEV_PASSWORD)),
      '403 CLIENT_NOT_ALLOWED',
    );
    assert.equal(
      await code(manager('MOBILE').m.signIn('admin.dev@example.test', DEV_PASSWORD)),
      '403 CLIENT_NOT_ALLOWED',
    );
    assert.equal(
      await code(manager('WEB').m.signIn('admin.dev@example.test', DEV_PASSWORD)),
      '403 CLIENT_NOT_ALLOWED',
    );
  });

  await check('a freshly registered (unverified) user cannot sign in', async () => {
    const reg = await anon.auth.register({ email, password, fullName: 'E2E Auth' });
    assert.equal(reg.user.status, 'PENDING_VERIFICATION');
    assert.equal(await code(manager('MOBILE').m.signIn(email, password)), '403 EMAIL_NOT_VERIFIED');
  });

  // Verify the throwaway account directly (email delivery is not part of this check).
  await db.query(`UPDATE users SET status = 'ACTIVE', "emailVerifiedAt" = now() WHERE email = $1`, [
    email,
  ]);

  await check(
    'a verified user without a business signs in on MOBILE and has no memberships yet',
    async () => {
      const { m, storage } = manager('MOBILE');
      const user = await m.signIn(email, password);
      assert.deepEqual(user.roles, []);
      assert.deepEqual(await m.client.businesses.memberships(), []);
      assert.ok(storage.peek()?.refreshToken);
    },
  );

  await check(
    'refresh rotates tokens; replaying the old refresh token revokes the whole session',
    async () => {
      const { m, storage } = manager('MOBILE');
      await m.signIn(email, password);
      const first = storage.peek();
      assert.equal(await m.refresh(), true);
      const second = storage.peek();
      assert.notEqual(first.refreshToken, second.refreshToken);
      assert.equal(await code(anon.auth.refresh(first.refreshToken)), '401 REFRESH_TOKEN_INVALID'); // reuse detected
      assert.equal(await code(anon.auth.refresh(second.refreshToken)), '401 REFRESH_TOKEN_INVALID'); // family revoked
    },
  );

  await check('an expired access token is refreshed silently on the next request', async () => {
    let offset = 0;
    const { m, storage } = manager('MOBILE', { now: () => Date.now() + offset });
    await m.signIn(email, password);
    const before = storage.peek().accessToken;
    offset = 16 * 60_000; // past the 15 min access-token lifetime
    assert.equal((await m.client.auth.me()).email, email);
    assert.notEqual(storage.peek().accessToken, before);
  });

  await check('restore() brings back a stored session', async () => {
    const a = manager('MOBILE');
    await a.m.signIn(email, password);
    const b = manager('MOBILE');
    await b.storage.save(a.storage.peek());
    assert.equal((await b.m.restore())?.email, email);
  });

  await check(
    'sign-out revokes the session server-side: the old refresh token is dead',
    async () => {
      const { m, storage } = manager('MOBILE');
      await m.signIn(email, password);
      const old = storage.peek().refreshToken;
      await m.signOut();
      assert.equal(storage.peek(), null);
      assert.equal(await code(anon.auth.refresh(old)), '401 REFRESH_TOKEN_INVALID');
    },
  );

  await check('a session revoked elsewhere is detected on restore and ends cleanly', async () => {
    const a = manager('MOBILE');
    await a.m.signIn(email, password);
    await anon.auth.logout(a.storage.peek().refreshToken); // e.g. "sign out everywhere" / password reset
    const b = manager('MOBILE');
    await b.storage.save(a.storage.peek());
    assert.equal(await b.m.restore(), null);
    assert.equal(b.storage.peek(), null);
    assert.deepEqual(b.ended, ['expired']);
  });

  await check('suspending the account ends live sessions and blocks new sign-ins', async () => {
    const live = manager('MOBILE', { now: () => Date.now() });
    await live.m.signIn(email, password);
    await db.query(`UPDATE users SET status = 'SUSPENDED' WHERE email = $1`, [email]);
    assert.equal(await code(live.m.client.auth.me()), '403 ACCOUNT_SUSPENDED');
    assert.equal(await code(manager('MOBILE').m.signIn(email, password)), '403 ACCOUNT_SUSPENDED');
    assert.equal(await live.m.refresh(), false);
    assert.deepEqual(live.ended, ['revoked']);
  });

  await check('forgot-password gives the same answer for unknown and known addresses', async () => {
    const known = await anon.auth.forgotPassword(email);
    const unknown = await anon.auth.forgotPassword('nobody-here@example.test');
    assert.equal(known.message, unknown.message);
  });
} finally {
  const { rows } = await db.query('SELECT id FROM users WHERE email = $1', [email]);
  const id = rows[0]?.id;
  if (id) {
    await db.query(`DELETE FROM audit_logs WHERE "actorId" = $1 OR "entityId" = $1::text`, [id]);
    await db.query('DELETE FROM users WHERE id = $1', [id]);
  }
  await db.end();
}

for (const [status, name, detail] of results)
  console.log(`${status === 'PASS' ? '✔' : '✘'} ${name}${detail ? `\n    ${detail}` : ''}`);
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
