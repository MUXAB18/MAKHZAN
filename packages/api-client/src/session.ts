import type { AuthTokens, AuthUser, ClientType } from '@makhzan/shared';
import { ApiClient } from './client';
import { ApiError, NetworkError, TimeoutError } from './errors';

/**
 * Token session for apps that hold tokens themselves (the mobile app). The browser apps never use
 * this: their tokens live in httpOnly cookies on the Next.js server instead.
 */

export interface StoredSession {
  accessToken: string;
  /** Epoch milliseconds. */
  accessTokenExpiresAt: number;
  refreshToken: string;
  refreshTokenExpiresAt: number;
}

/** Persistence port. Mobile implements it with the OS keychain (expo-secure-store). */
export interface SessionStorage {
  load(): Promise<StoredSession | null>;
  save(session: StoredSession): Promise<void>;
  clear(): Promise<void>;
}

export type SignOutReason = 'user' | 'expired' | 'revoked';

export interface SessionManagerOptions {
  baseUrl: string;
  clientType: ClientType;
  storage: SessionStorage;
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** Clock, for tests. */
  now?: () => number;
  /** Refresh this long before the access token expires. Default 30 s. */
  refreshSkewMs?: number;
  /** Called whenever the session ends (also when the server revoked it). */
  onSignedOut?: (reason: SignOutReason) => void;
}

export const toStoredSession = (tokens: AuthTokens, now: number): StoredSession => ({
  accessToken: tokens.accessToken,
  accessTokenExpiresAt: now + tokens.expiresIn * 1000,
  refreshToken: tokens.refreshToken,
  refreshTokenExpiresAt: new Date(tokens.refreshTokenExpiresAt).getTime(),
});

/**
 * Owns sign-in, silent refresh, restoration and sign-out.
 *  - Refresh tokens rotate on every use, so refreshes are single-flight (concurrent callers share one).
 *  - A refresh the server REJECTS (revoked, expired, reused, suspended) ends the session; a refresh that
 *    fails because the network is down does not (the user stays signed in and can retry).
 *  - Tokens only ever pass through `storage`; nothing is logged.
 */
export class SessionManager {
  /** Authenticated client: attaches the access token and refreshes it when it is about to expire. */
  readonly client: ApiClient;
  private readonly anonymous: ApiClient;
  private session: StoredSession | null = null;
  private inflight: Promise<boolean> | null = null;
  private readonly now: () => number;
  private readonly skew: number;

  constructor(private readonly options: SessionManagerOptions) {
    this.now = options.now ?? Date.now;
    this.skew = options.refreshSkewMs ?? 30_000;
    const shared = { baseUrl: options.baseUrl, fetch: options.fetch, timeoutMs: options.timeoutMs };
    this.anonymous = new ApiClient(shared);
    this.client = new ApiClient({
      ...shared,
      tokenProvider: {
        getAccessToken: () => this.accessToken(),
        // The API said 401: the access token is dead (revoked session, clock skew). One refresh
        // attempt decides whether the session survives.
        onUnauthorized: async () => {
          await this.refresh();
        },
      },
    });
  }

  get isSignedIn(): boolean {
    return this.session !== null;
  }

  /** Loads a stored session and returns its user, or null when there is none / it is no longer valid. */
  async restore(signal?: AbortSignal): Promise<AuthUser | null> {
    const stored = await this.options.storage.load();
    if (!stored || stored.refreshTokenExpiresAt <= this.now()) {
      if (stored) await this.options.storage.clear();
      return null;
    }
    this.session = stored;
    try {
      return await this.client.auth.me({ signal });
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        await this.end('expired');
        return null;
      }
      throw error; // offline etc.: keep the session, let the caller offer a retry
    }
  }

  async signIn(email: string, password: string, signal?: AbortSignal): Promise<AuthUser> {
    const { user, tokens } = await this.anonymous.auth.login(
      { email, password, clientType: this.options.clientType },
      { signal },
    );
    this.session = toStoredSession(tokens, this.now());
    await this.options.storage.save(this.session);
    return user;
  }

  /** Signs in with a Google ID token; the server creates the account on first use. */
  async signInWithGoogle(idToken: string, signal?: AbortSignal): Promise<AuthUser> {
    const { user, tokens } = await this.anonymous.auth.google(
      { idToken, clientType: this.options.clientType },
      { signal },
    );
    this.session = toStoredSession(tokens, this.now());
    await this.options.storage.save(this.session);
    return user;
  }

  /** Revokes the session on the server (best effort) and always wipes it locally. */
  async signOut(): Promise<void> {
    const refreshToken =
      this.session?.refreshToken ?? (await this.options.storage.load())?.refreshToken;
    if (refreshToken) {
      try {
        await this.anonymous.auth.logout(refreshToken, { timeoutMs: 5_000 });
      } catch {
        // Offline or already revoked: local cleanup below is what matters to the user.
      }
    }
    await this.end('user');
  }

  /** Forces a refresh now. Resolves true when a valid session remains. */
  refresh(): Promise<boolean> {
    this.inflight ??= this.doRefresh().finally(() => {
      this.inflight = null;
    });
    return this.inflight;
  }

  private async accessToken(): Promise<string | null> {
    if (!this.session) return null;
    if (this.session.accessTokenExpiresAt - this.skew <= this.now()) await this.refresh();
    return this.session?.accessToken ?? null;
  }

  private async doRefresh(): Promise<boolean> {
    const current = this.session;
    if (!current) return false;
    if (current.refreshTokenExpiresAt <= this.now()) {
      await this.end('expired');
      return false;
    }
    try {
      const { tokens } = await this.anonymous.auth.refresh(current.refreshToken);
      this.session = toStoredSession(tokens, this.now());
      await this.options.storage.save(this.session);
      return true;
    } catch (error) {
      if (error instanceof NetworkError || error instanceof TimeoutError)
        return this.session !== null;
      if (error instanceof ApiError) {
        // 401 = revoked / expired / reused; 403 = account suspended or no longer allowed here.
        await this.end(error.status === 403 ? 'revoked' : 'expired');
        return false;
      }
      throw error;
    }
  }

  private async end(reason: SignOutReason): Promise<void> {
    const hadSession = this.session !== null;
    this.session = null;
    await this.options.storage.clear();
    if (hadSession) this.options.onSignedOut?.(reason);
  }
}
