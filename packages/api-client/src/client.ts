import {
  API_PREFIX,
  API_VERSION,
  type ApiErrorBody,
  type ApiResponse,
  type ApiSuccessResponse,
  type HealthStatus,
} from '@makhzan/shared';

export interface ApiClientOptions {
  /** Origin of the API, e.g. `http://localhost:4000`. No trailing path. */
  baseUrl: string;
  /** Optional hook for attaching auth headers once authentication exists. */
  getHeaders?: () => Record<string, string> | Promise<Record<string, string>>;
  fetch?: typeof fetch;
}

/** Thrown for every non-success API response, carrying the server's error body. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: ApiErrorBody,
  ) {
    super(body.message);
    this.name = 'ApiError';
  }
}

export class ApiClient {
  private readonly root: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: ApiClientOptions) {
    this.root = `${options.baseUrl.replace(/\/+$/, '')}/${API_PREFIX}/${API_VERSION}`;
    this.fetchImpl = options.fetch ?? fetch;
  }

  /** Performs a request and unwraps the standard response envelope. */
  async request<T>(path: string, init: RequestInit = {}): Promise<ApiSuccessResponse<T>> {
    const extra = (await this.options.getHeaders?.()) ?? {};
    const res = await this.fetchImpl(`${this.root}${path}`, {
      ...init,
      headers: { Accept: 'application/json', ...extra, ...init.headers },
    });

    let payload: ApiResponse<T>;
    try {
      payload = (await res.json()) as ApiResponse<T>;
    } catch {
      throw new ApiError(res.status, {
        code: 'INVALID_RESPONSE',
        message: `Non-JSON response (HTTP ${res.status})`,
      });
    }

    if (!payload.success) throw new ApiError(res.status, payload.error);
    return payload;
  }

  async health(): Promise<HealthStatus> {
    return (await this.request<HealthStatus>('/health')).data;
  }
}
