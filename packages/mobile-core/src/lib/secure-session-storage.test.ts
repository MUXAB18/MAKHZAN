import { describe, expect, it } from 'vitest';
import { createSecureSessionStorage, type SecureStoreLike } from './secure-session-storage';

function fakeStore() {
  const data = new Map<string, string>();
  const seenOptions: object[] = [];
  const store: SecureStoreLike = {
    getItemAsync: async (k, o) => (seenOptions.push(o ?? {}), data.get(k) ?? null),
    setItemAsync: async (k, v, o) => void (seenOptions.push(o ?? {}), data.set(k, v)),
    deleteItemAsync: async (k) => void data.delete(k),
  };
  return { store, data, seenOptions };
}

const session = {
  accessToken: 'access-token-value',
  accessTokenExpiresAt: 1_000,
  refreshToken: 'refresh-token-value',
  refreshTokenExpiresAt: 2_000,
};

describe('createSecureSessionStorage', () => {
  it('round-trips a session through the secure store', async () => {
    const { store } = fakeStore();
    const storage = createSecureSessionStorage(store);
    expect(await storage.load()).toBeNull();
    await storage.save(session);
    expect(await storage.load()).toEqual(session);
  });

  it('stores access and refresh tokens as separate, valid SecureStore entries', async () => {
    const { store, data } = fakeStore();
    await createSecureSessionStorage(store).save(session);
    expect([...data.keys()].sort()).toEqual(['makhzan.session.access', 'makhzan.session.refresh']);
    for (const key of data.keys()) expect(key).toMatch(/^[A-Za-z0-9._-]+$/); // SecureStore key rules
    for (const value of data.values()) expect(value.length).toBeLessThan(2048);
  });

  it('forwards keychain options to every call', async () => {
    const { store, seenOptions } = fakeStore();
    const storage = createSecureSessionStorage(store, {
      keychainAccessible: 'when-unlocked-this-device-only',
    });
    await storage.save(session);
    await storage.load();
    await storage.clear();
    expect(seenOptions.length).toBeGreaterThan(0);
    expect(
      seenOptions.every(
        (o) =>
          (o as { keychainAccessible?: string }).keychainAccessible ===
          'when-unlocked-this-device-only',
      ),
    ).toBe(true);
  });

  it('wipes both entries on clear', async () => {
    const { store, data } = fakeStore();
    const storage = createSecureSessionStorage(store);
    await storage.save(session);
    await storage.clear();
    expect(data.size).toBe(0);
    expect(await storage.load()).toBeNull();
  });

  it('treats corrupt or partial data as "no session" instead of throwing', async () => {
    const { store, data } = fakeStore();
    const storage = createSecureSessionStorage(store);
    data.set('makhzan.session.access', '{not json');
    data.set('makhzan.session.refresh', JSON.stringify({ token: 'r', expiresAt: 1 }));
    expect(await storage.load()).toBeNull();
    data.set('makhzan.session.access', JSON.stringify({ token: 5, expiresAt: 'x' }));
    expect(await storage.load()).toBeNull();
    data.delete('makhzan.session.refresh');
    data.set('makhzan.session.access', JSON.stringify({ token: 'a', expiresAt: 1 }));
    expect(await storage.load()).toBeNull();
  });
});
