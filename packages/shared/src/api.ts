/** Pagination metadata returned with every list endpoint. */
export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export type SortOrder = 'asc' | 'desc';

/** Successful response envelope. Every API success response has this shape. */
export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorBody {
  /** Stable machine-readable code, e.g. `VALIDATION_FAILED`, `NOT_FOUND`. */
  code: string;
  message: string;
  details?: unknown;
}

/** Error response envelope. Every API error response has this shape. */
export interface ApiErrorResponse {
  success: false;
  error: ApiErrorBody;
  path: string;
  timestamp: string;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface HealthStatus {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
  uptimeSeconds: number;
  timestamp: string;
}
