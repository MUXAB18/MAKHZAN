export type QueryValue =
  string | number | boolean | null | undefined | readonly (string | number | boolean)[];

/**
 * How the client obtains credentials. Apps implement this once (web: cookie/session helper,
 * mobile: secure storage). The authentication phase supplies real implementations.
 */
export interface TokenProvider {
  getAccessToken(): string | null | undefined | Promise<string | null | undefined>;
  /** Called when the API answers 401, before the error is thrown (refresh, sign out, redirect…). */
  onUnauthorized?(): void | Promise<void>;
}

export interface ApiClientOptions {
  /** Origin of the API, e.g. `http://localhost:4000`. The `/api/v1` prefix is added by the client. */
  baseUrl: string;
  /** Per-request timeout. Default 15 000 ms; `0` disables. */
  timeoutMs?: number;
  tokenProvider?: TokenProvider;
  /** Headers sent with every request (per-request headers win). */
  defaultHeaders?: Record<string, string>;
  /** Custom fetch (tests, SSR, polyfills). Defaults to the global `fetch`. */
  fetch?: typeof fetch;
}

export interface RequestOptions {
  query?: Record<string, QueryValue>;
  /** JSON-serialized body. */
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Overrides the client's timeout for this request. */
  timeoutMs?: number;
}
