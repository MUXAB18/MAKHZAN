import type { SessionStorage, StoredSession } from '@makhzan/api-client';

/** The slice of `expo-secure-store` we use (lets tests inject an in-memory fake). */
export interface SecureStoreLike {
  getItemAsync(key: string, options?: object): Promise<string | null>;
  setItemAsync(key: string, value: string, options?: object): Promise<void>;
  deleteItemAsync(key: string, options?: object): Promise<void>;
}

// SecureStore keys may only contain letters, digits, '.', '-' and '_'.
const ACCESS_KEY = 'makhzan.session.access';
const REFRESH_KEY = 'makhzan.session.refresh';

interface Part {
  token: string;
  expiresAt: number;
}

const parse = (raw: string | null): Part | null => {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Part>;
    return typeof value.token === 'string' && typeof value.expiresAt === 'number'
      ? { token: value.token, expiresAt: value.expiresAt }
      : null;
  } catch {
    return null;
  }
};

/**
 * Persists the session in the OS keychain/keystore (iOS Keychain / Android Keystore via
 * expo-secure-store), never in AsyncStorage. Access and refresh tokens use separate entries
 * (SecureStore values are limited to ~2 KB each). Corrupt or partial data counts as "no session".
 */
export function createSecureSessionStorage(
  store: SecureStoreLike,
  options: object = {},
): SessionStorage {
  return {
    async load(): Promise<StoredSession | null> {
      const [access, refresh] = await Promise.all([
        store.getItemAsync(ACCESS_KEY, options).then(parse),
        store.getItemAsync(REFRESH_KEY, options).then(parse),
      ]);
      if (!access || !refresh) return null;
      return {
        accessToken: access.token,
        accessTokenExpiresAt: access.expiresAt,
        refreshToken: refresh.token,
        refreshTokenExpiresAt: refresh.expiresAt,
      };
    },
    async save(session: StoredSession): Promise<void> {
      await store.setItemAsync(
        REFRESH_KEY,
        JSON.stringify({ token: session.refreshToken, expiresAt: session.refreshTokenExpiresAt }),
        options,
      );
      await store.setItemAsync(
        ACCESS_KEY,
        JSON.stringify({ token: session.accessToken, expiresAt: session.accessTokenExpiresAt }),
        options,
      );
    },
    async clear(): Promise<void> {
      await Promise.all([
        store.deleteItemAsync(ACCESS_KEY, options),
        store.deleteItemAsync(REFRESH_KEY, options),
      ]);
    },
  };
}
