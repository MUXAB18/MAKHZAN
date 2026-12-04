import {
  API_PREFIX,
  API_VERSION,
  type ApiResponse,
  type ApiSuccessResponse,
  type HealthStatus,
  type Page,
} from '@makhzan/shared';
import { AuthApi } from './auth';
import {
  ConversationsApi,
  NotificationsApi,
  OrdersApi,
  ProductsApi,
  QuotationsApi,
} from './marketplace';
import { BusinessesApi, BuyersApi, SuppliersApi, VerificationAdminApi } from './business';
import { AdminApi, MeApi } from './dashboard';
import { AbortedError, ApiError, InvalidResponseError, NetworkError, TimeoutError } from './errors';
import type { ApiClientOptions, QueryValue, RequestOptions } from './types';

const DEFAULT_TIMEOUT_MS = 15_000;

export function buildQueryString(query: Record<string, QueryValue> | undefined): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) value.forEach((item) => params.append(key, String(item)));
    else params.append(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

export class ApiClient {
  private readonly root: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  /** Authentication endpoints: `client.auth.login(...)`. */
  readonly auth = new AuthApi(this);
  /** Staff-only listings and dashboard data: `client.admin.users(...)`. */
  readonly admin = new AdminApi(this);
  /** The signed-in customer's own data: `client.me.dashboard()`. */
  readonly me = new MeApi(this);
  /** Businesses, members, documents and verification: `client.businesses.create(...)`. */
  readonly businesses = new BusinessesApi(this);
  readonly buyers = new BuyersApi(this);
  readonly suppliers = new SuppliersApi(this);
  readonly products = new ProductsApi(this);
  readonly quotations = new QuotationsApi(this);
  readonly orders = new OrdersApi(this);
  readonly conversations = new ConversationsApi(this);
  readonly notifications = new NotificationsApi(this);
  /** Platform administrators only. */
  readonly verification = new VerificationAdminApi(this);

  constructor(private readonly options: ApiClientOptions) {
    this.root = `${options.baseUrl.replace(/\/+$/, '')}/${API_PREFIX}/${API_VERSION}`;
    this.fetchImpl = options.fetch ?? ((...args) => fetch(...args));
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  /** Performs a request and returns the full success envelope (`data` + optional `meta`). */
  async request<T>(
    method: string,
    path: string,
    { query, body, headers, signal, timeoutMs }: RequestOptions = {},
  ): Promise<ApiSuccessResponse<T>> {
    const requestHeaders: Record<string, string> = {
      Accept: 'application/json',
      ...this.options.defaultHeaders,
    };
    if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';
    const token = await this.options.tokenProvider?.getAccessToken();
    if (token) requestHeaders.Authorization = `Bearer ${token}`;
    Object.assign(requestHeaders, headers);

    const response = await this.send(`${this.root}${path}${buildQueryString(query)}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      timeoutMs: timeoutMs ?? this.timeoutMs,
    });

    const payload = await this.parse<T>(response);
    if (!payload.success) {
      if (response.status === 401) await this.options.tokenProvider?.onUnauthorized?.();
      throw new ApiError(response.status, payload.error);
    }
    return payload;
  }

  get<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.data<T>('GET', path, options);
  }
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.data<T>('POST', path, { ...options, body });
  }
  put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.data<T>('PUT', path, { ...options, body });
  }
  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.data<T>('PATCH', path, { ...options, body });
  }
  delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.data<T>('DELETE', path, options);
  }

  /** GET a paginated list: returns the items together with their pagination metadata. */
  async getPage<T>(path: string, options?: RequestOptions): Promise<Page<T>> {
    const { data, meta } = await this.request<T[]>('GET', path, options);
    if (!meta) throw new InvalidResponseError(200);
    return { items: data, meta };
  }

  health(options?: RequestOptions): Promise<HealthStatus> {
    return this.get<HealthStatus>('/health', options);
  }

  private async data<T>(method: string, path: string, options?: RequestOptions): Promise<T> {
    return (await this.request<T>(method, path, options)).data;
  }

  private async send(
    url: string,
    { timeoutMs, signal, ...init }: RequestInit & { timeoutMs: number },
  ): Promise<Response> {
    if (signal?.aborted) throw new AbortedError();
    const controller = new AbortController();
    let timedOut = false;
    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, timeoutMs)
        : undefined;
    const onAbort = () => controller.abort();
    signal?.addEventListener('abort', onAbort, { once: true });

    try {
      return await this.fetchImpl(url, { ...init, signal: controller.signal });
    } catch (error) {
      if (timedOut) throw new TimeoutError(timeoutMs);
      if (signal?.aborted) throw new AbortedError();
      throw new NetworkError(error);
    } finally {
      if (timer) clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  private async parse<T>(response: Response): Promise<ApiResponse<T>> {
    if (response.status === 204) return { success: true, data: undefined as T };
    try {
      const payload = (await response.json()) as ApiResponse<T>;
      if (typeof payload !== 'object' || payload === null || typeof payload.success !== 'boolean') {
        throw new Error('not an envelope');
      }
      return payload;
    } catch {
      throw new InvalidResponseError(response.status);
    }
  }
}
